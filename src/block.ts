import { MarkdownRenderChild, Menu, Notice, setIcon, setTooltip } from "obsidian";
import type { DiagramIdentity } from "./diagram-layout";
import type CleanMermaidPlugin from "./main";
import { clamp, computeFit, MAX_SCALE, MIN_SCALE } from "./fit";
import { peekRendered, PeleMathUnsupportedError, renderDiagram, type RenderRequest, type RenderedDiagram } from "./renderer";
import { svgToDataUrl } from "./svg-utils";
import { resolveActiveTheme, themeCanvasColor, themeIdentity, type ThemeDefinition } from "./themes";
import {
	copyDiagramPng,
	copyDiagramSource,
	exportDiagramPng,
	exportDiagramSvg,
	type ExportBundle,
} from "./export";
import { parseBlockDirectives } from "./directives";
import { resolveLayout, type LayoutEngine, type LayoutResolution } from "./layout";
import { DiagramViewerModal } from "./viewer";
import { markViewerOpened, shouldShowViewerHint, viewerOpened } from "./hints";

/** 重建卡片时要保住的手动视角。 */
interface ManualView {
	zoom: number;
	tx: number;
	ty: number;
	width: number;
	height: number;
}

const LAYOUT_NAMES: Record<LayoutEngine, string> = { elk: "ELK", dagre: "Dagre", pele: "Pele" };

/**
 * 一个已渲染的 ```mermaid 块：负责渲染图表、套上卡片，并持有全部交互
 * （自适应居中、缩放、平移、工具条、导出）。
 */
export class CleanMermaidBlock extends MarkdownRenderChild {
	private readonly plugin: CleanMermaidPlugin;
	private readonly source: string;

	private token = 0;
	private signature = "";
	private rendered: RenderedDiagram | null = null;
	private theme: ThemeDefinition | null = null;
	private plainMode = false;
	private showingSource = false;

	private cardEl: HTMLDivElement | null = null;
	private canvasEl: HTMLDivElement | null = null;
	private mediaEl: HTMLElement | SVGElement | null = null;
	private zoomBadgeEl: HTMLDivElement | null = null;
	private resizeObserver: ResizeObserver | null = null;
	private menuEl: HTMLDivElement | null = null;
	private layoutMenu: Menu | null = null;
	/** 上次用来决定适配的输入，用来区分「改适配参数」与「改无关设置」。 */
	private fitInputs = "";
	/** 决定渲染几何的因素；只有它变了才该丢掉用户的手动视角。 */
	private geometrySignature = "";

	/** 关闭菜单的唯一入口：卡片重建后仍指向当前这张菜单。 */
	private readonly closeMenu = (): void => {
		this.menuEl?.addClass("cm-hidden");
		this.plugin.releaseMenu(this.closeMenu);
	};

	private readonly zoomState = { manual: false, zoom: 1, tx: 0, ty: 0 };

	constructor(
		containerEl: HTMLElement,
		source: string,
		readonly identity: DiagramIdentity | undefined,
		plugin: CleanMermaidPlugin,
		private readonly editSource?: () => boolean,
	) {
		super(containerEl);
		this.source = source;
		this.plugin = plugin;
	}

	onload(): void {
		this.containerEl.addClass("cm-host");
		if (this.containerEl.querySelector(".mermaid")) {
			// 容器里已经有一个 mermaid 容器：说明还有别的东西也在渲染它。
			this.plugin.warnAboutConflict();
		}
		this.plugin.registerBlock(this);
		// 「点外面关闭」只登记一次：卡片重建会反复创建菜单，但监听不该跟着叠加。
		this.registerDomEvent(document, "click", () => this.closeMenu());
		void this.refresh(true);
	}

	onunload(): void {
		this.plugin.unregisterBlock(this);
		this.plugin.releaseMenu(this.closeMenu);
		this.layoutMenu?.hide();
		this.token++;
		this.resizeObserver?.disconnect();
		this.resizeObserver = null;
		this.containerEl.removeClass("cm-host");
		this.containerEl.empty();
	}

	/** 外观 / 主题变了才重渲染，否则只重新适配尺寸。 */
	async refresh(force = false): Promise<void> {
		const settings = this.plugin.settings;
		const { directives, code } = parseBlockDirectives(this.source, settings.enableDirectives);
		const isDark = this.plugin.isDark();

		const plain = !settings.enableRendering || directives.plain === true;
		const theme = plain ? null : resolveActiveTheme(settings, isDark, directives.themeId);
		const { layout, peleFallback } = this.layoutSelection(plain, directives.layout);

		// 几何因素与「只影响界面/导出」的因素分开记：换语言、切换图片化都会重建卡片，
		// 但没必要把用户的缩放/平移丢掉。
		const geometry = [
			plain ? `plain:${isDark ? "dark" : "light"}` : themeIdentity(theme),
			layout,
			settings.elkMergeEdges,
			settings.elkNodePlacement,
			settings.decisionShape,
		].join("|");
		const signature = [geometry, settings.imageify ? "img" : "svg", this.plugin.language].join("|");
		const fitInputs = `${settings.fitMode}|${settings.maxUpscale}|${settings.maxHeightVh}`;

		if (!force && this.rendered && signature === this.signature) {
			this.cardEl?.toggleClass("cm-toolbar-always", settings.toolbarMode === "always");
			this.syncViewerHint();
			// 只有真正改变适配输入时才让手动缩放失效；改 PNG 倍率、工具条显示方式
			// 这类设置不该把图弹回自适应。
			const fitChanged = fitInputs !== this.fitInputs;
			this.fitInputs = fitInputs;
			if (this.zoomState.manual && !fitChanged) {
				this.applyTransform();
			} else {
				this.applyFit();
			}
			return;
		}

		if (peleFallback) {
			this.plugin.notePeleFallback();
		}

		const previous = this.rendered;
		const preserve: ManualView | null =
			this.zoomState.manual && previous && geometry === this.geometrySignature
				? {
						zoom: this.zoomState.zoom,
						tx: this.zoomState.tx,
						ty: this.zoomState.ty,
						width: previous.width,
						height: previous.height,
					}
				: null;

		this.fitInputs = fitInputs;
		this.geometrySignature = geometry;
		this.signature = signature;
		this.theme = theme;
		this.plainMode = plain;

		const token = ++this.token;
		const request: RenderRequest = {
			code,
			theme,
			layout,
			elkMergeEdges: settings.elkMergeEdges,
			elkNodePlacement: settings.elkNodePlacement,
			decisionShape: settings.decisionShape,
			plain,
		};

		// 命中缓存的图不 await，直接构建：块必须在出现的那一帧就落到最终高度，否则
		// CodeMirror 会围着它重新测量整篇笔记。
		const cached = peekRendered(request);
		if (cached) {
			this.build(cached, plain, preserve);
			return;
		}

		try {
			const rendered = await renderDiagram(request);
			if (token !== this.token || !this.containerEl.isConnected) {
				return;
			}
			this.build(rendered, plain, preserve);
		} catch (error) {
			if (token !== this.token) {
				return;
			}
			console.error("[clean-mermaid] failed to render a diagram", error);
			this.rendered = null;
			this.showError(error, layout === "pele");
		}
	}

	private layoutSelection(plain: boolean, directive?: LayoutEngine) {
		const { settings, pele } = this.plugin;
		const override = this.identity && this.plugin.getDiagramLayout(this.identity);
		const wanted = override ?? directive ?? settings.layoutEngine;
		const resolution = resolveLayout({ plain, wanted, defaultLayout: settings.layoutEngine, pele });
		return { ...resolution, override, directive, plain };
	}

	private build(rendered: RenderedDiagram, plain: boolean, preserve: ManualView | null): void {
		this.layoutMenu?.hide();
		this.rendered = rendered;
		if (plain) {
			this.buildPlainView(rendered);
		} else {
			this.buildCard(rendered, preserve);
		}
	}

	private buildPlainView(rendered: RenderedDiagram): void {
		this.containerEl.empty();
		this.cardEl = null;
		this.canvasEl = null;
		this.resizeObserver?.disconnect();
		this.resizeObserver = null;

		const wrap = this.containerEl.createDiv({ cls: "cm-block cm-plain" });
		const image = wrap.createEl("img", { cls: "cm-media-plain" });
		image.src = svgToDataUrl(rendered.svg);
		image.draggable = false;
		this.bindDiagramImage(image);
		this.mediaEl = image;
	}

	private buildCard(rendered: RenderedDiagram, preserve: ManualView | null): void {
		const settings = this.plugin.settings;
		this.containerEl.empty();
		this.plugin.releaseMenu(this.closeMenu);
		this.menuEl = null;

		const wrap = this.containerEl.createDiv({ cls: "cm-block" });
		const card = wrap.createDiv({ cls: "cm-card" });
		card.toggleClass("cm-toolbar-always", settings.toolbarMode === "always");
		card.style.setProperty("--cm-canvas-bg", themeCanvasColor(this.theme));

		const stage = card.createDiv({ cls: "cm-stage" });
		const canvas = stage.createDiv({ cls: "cm-canvas" });
		this.cardEl = card;
		this.canvasEl = canvas;

		if (settings.imageify) {
			const image = canvas.createEl("img", { cls: "cm-media-image" });
			image.src = svgToDataUrl(rendered.svg);
			image.draggable = false;
			this.bindDiagramImage(image);
			this.mediaEl = image;
		} else {
			const document_ = new DOMParser().parseFromString(rendered.svg, "image/svg+xml");
			const svgEl = document.importNode(document_.documentElement, true) as unknown as SVGElement;
			svgEl.addClass("cm-media-image");
			canvas.appendChild(svgEl);
			this.mediaEl = svgEl;
		}

		const menuButton = this.buildToolbar(stage);
		this.bindInteractions(canvas);
		this.observeResize(card);
		this.removeStrayRenderers();
		// 首次渲染出一张卡片时做一次性告知；之后的发现靠工具条上的「双击展开」标签。
		this.plugin.announceViewerHint();
		// SVG 自带原始尺寸，所以适配必须在这一步同步做完 —— 先让 CodeMirror 量到原始大小、
		// 下一帧才改成适配后的大小，笔记就会跳两次。重建只是换了界面文案（几何没变）时，
		// 把用户手动缩放/平移原样放回去。
		if (!this.restoreManualView(rendered, preserve) && !this.applyFit()) {
			this.scheduleFit();
		}
		if (this.showingSource) {
			this.showSource(stage, menuButton, false);
		}
	}

	private buildToolbar(stage: HTMLDivElement): HTMLButtonElement {
		const plugin = this.plugin;
		const toolbar = stage.createDiv({ cls: "cm-toolbar" });

		// 「双击展开」的教学标签：显示条件与文案统一在 syncViewerHint() 里，
		// 设置刷新后也走同一处，避免标签与当前双击行为不一致（ADR 0002）。
		this.syncViewerHint();

		const moreLabel = plugin.t("More actions", "更多操作", "その他の操作", "추가 작업");
		const menuButton = toolbar.createEl("button", { cls: "cm-btn" });
		setTooltip(menuButton, moreLabel);
		setIcon(menuButton, "more-horizontal");

		// 悬浮提示只写动作名。**不要**再写 title —— Obsidian 的提示按 aria-label 渲染，
		// 两个属性同时写着会弹出两个叠在一起的气泡。双击提示归左边的教学标签，不在这里重复。
		const expandLabel = plugin.t("Expand diagram", "展开图表", "図を拡大表示", "다이어그램 확대 보기");
		const expandButton = toolbar.createEl("button", { cls: "cm-btn" });
		setTooltip(expandButton, expandLabel);
		setIcon(expandButton, "maximize-2");

		const menu = stage.createDiv({ cls: "cm-menu cm-hidden" });
		this.menuEl = menu;
		const addItem = (icon: string, label: string, action: () => void | Promise<void>): void => {
			const item = menu.createEl("button", { cls: "cm-menu-item" });
			const iconEl = item.createSpan({ cls: "cm-menu-icon" });
			setIcon(iconEl, icon);
			item.createSpan({ text: label });
			this.registerDomEvent(item, "click", (event) => {
				event.stopPropagation();
				this.closeMenu();
				void action();
			});
		};
		addItem("image", plugin.t("Download PNG", "下载 PNG", "PNG をダウンロード", "PNG 다운로드"), () => this.exportPng());
		addItem("download", plugin.t("Download SVG", "下载 SVG", "SVG をダウンロード", "SVG 다운로드"), () => this.exportSvg());
		addItem("copy", plugin.t("Copy image", "复制图片", "画像をコピー", "이미지 복사"), () => this.copyImage());
		addItem("code", plugin.t("Copy source", "复制源码", "ソースコードをコピー", "소스 코드 복사"), () => this.copySource());
		addItem("file-code", plugin.t("Show as source code", "显示为源代码", "ソースコードを表示", "소스 코드로 표시"), () => {
			if (!this.editSource?.()) {
				this.showSource(stage, menuButton);
			}
		});
		const identity = this.identity;
		if (identity) {
			addItem("workflow", plugin.t("Layout", "布局", "レイアウト", "레이아웃"), () => this.showLayoutMenu(identity, menuButton));
		}
		addItem("rotate-ccw", plugin.t("Reset zoom", "复位缩放", "倍率をリセット", "배율 초기화"), () => this.resetZoom());

		this.registerDomEvent(menuButton, "click", (event) => {
			event.stopPropagation();
			if (menu.hasClass("cm-hidden")) {
				// 打开自己之前先让上一张卡片的菜单关上，同一时刻只留一个。
				this.plugin.claimMenu(this.closeMenu);
				menu.removeClass("cm-hidden");
			} else {
				this.closeMenu();
			}
		});
		this.registerDomEvent(expandButton, "click", (event) => {
			event.stopPropagation();
			this.closeMenu();
			this.openViewer();
		});

		const badge = stage.createDiv({ cls: "cm-zoom-badge cm-hidden" });
		setTooltip(badge, plugin.t("Reset zoom", "复位缩放", "倍率をリセット", "배율 초기화"));
		this.registerDomEvent(badge, "click", (event) => {
			event.stopPropagation();
			this.closeMenu();
			this.resetZoom();
		});
		this.zoomBadgeEl = badge;
		return menuButton;
	}

	private showLayoutMenu(identity: DiagramIdentity, anchor: HTMLButtonElement): void {
		const plugin = this.plugin;
		const menu = new Menu().setUseNativeMenu(false);
		const close = () => menu.hide();
		menu.onHide(() => {
			this.layoutMenu = null;
			plugin.releaseMenu(close);
		});
		const { directives } = parseBlockDirectives(this.source, plugin.settings.enableDirectives);
		const selection = this.layoutSelection(!plugin.settings.enableRendering || directives.plain === true, directives.layout);
		menu.addItem((item) => item.setTitle(this.layoutStatus(selection)).setIsLabel(true));
		menu.addSeparator();
		// 没有宿主 Pele（Obsidian 1.15 之前）时留着这一项但置灰，让人知道它存在、只是用不了。
		const peleUnavailable = plugin.pele === "unavailable";
		const choices: { label: string; layout?: LayoutEngine; disabled?: boolean }[] = [
			{ label: plugin.t("Follow directive or default", "跟随指令或默认布局", "指示または既定の設定に従う", "지시문 또는 기본 설정 따르기") },
			{ label: LAYOUT_NAMES.elk, layout: "elk" },
			{ label: LAYOUT_NAMES.dagre, layout: "dagre" },
			{
				label: peleUnavailable
					? plugin.t("Pele (requires Obsidian 1.15+)", "Pele（需要 Obsidian 1.15+）", "Pele（Obsidian 1.15 以降が必要）", "Pele(Obsidian 1.15 이상 필요)")
					: LAYOUT_NAMES.pele,
				layout: "pele",
				disabled: peleUnavailable,
			},
		];
		for (const { label, layout, disabled } of choices) {
			menu.addItem((item) => {
				item.setTitle(label).setChecked(layout === selection.override).setDisabled(disabled === true);
				if (disabled) {
					return;
				}
				item.onClick(async () => {
					try {
						await plugin.setDiagramLayout(identity, layout);
					} catch (error) {
						console.warn("[clean-mermaid] failed to save a diagram layout", error);
						new Notice(plugin.t("Could not save the diagram layout.", "无法保存图表布局。", "図のレイアウトを保存できませんでした。", "다이어그램 레이아웃을 저장하지 못했습니다."));
					}
				});
			});
		}
		const { left, bottom } = anchor.getBoundingClientRect();
		plugin.claimMenu(close);
		this.layoutMenu = menu;
		menu.showAtPosition({ x: left, y: bottom }, anchor.ownerDocument);
	}

	private layoutStatus(selection: LayoutResolution & { override?: LayoutEngine; directive?: LayoutEngine; plain: boolean }): string {
		const t = this.plugin.t.bind(this.plugin);
		const actual = this.rendered?.mermaidLayout;
		if (actual?.kind === "custom") {
			return t("Layout is built into this diagram type", "此图表类型使用自己的排版", "この図の種類は独自のレイアウトを使用します", "이 다이어그램 유형에는 자체 레이아웃이 있습니다");
		}
		if (actual?.kind === "graph" && !actual.found) {
			return t("Current layout: Mermaid fallback", "当前布局：Mermaid 回退布局", "現在のレイアウト：Mermaid の代替レイアウト", "현재 레이아웃: Mermaid 대체 레이아웃");
		}

		let name = LAYOUT_NAMES[selection.layout];
		let source: string;
		if (actual?.kind === "graph" && actual.name !== selection.layout) {
			name = actual.name === "dagre" ? LAYOUT_NAMES.dagre : actual.name;
			source = t("Mermaid source", "Mermaid 源码", "Mermaid ソース", "Mermaid 소스");
		} else if (selection.peleFallback) {
			source = t("Pele unavailable", "Pele 不可用", "Pele を使用できません", "Pele 사용 불가");
		} else if (selection.plain && selection.layout !== "pele") {
			source = t("Plain block", "plain 块", "素の表示", "기본 표시");
		} else if (selection.override) {
			source = t("Diagram choice", "单图选择", "図ごとの選択", "다이어그램별 선택");
		} else if (selection.directive) {
			source = "cm:layout";
		} else {
			source = t("Default setting", "默认设置", "既定の設定", "기본 설정");
		}
		return this.rendered
			? t(`Current layout: ${name} (${source})`, `当前布局：${name}（${source}）`, `現在のレイアウト：${name}（${source}）`, `현재 레이아웃: ${name} (${source})`)
			: t(`Selected layout: ${name} (${source})`, `所选布局：${name}（${source}）`, `選択中のレイアウト：${name}（${source}）`, `선택한 레이아웃: ${name} (${source})`);
	}

	private showSource(stage: HTMLDivElement, menuButton: HTMLButtonElement, focus = true): void {
		const view = createDiv({ cls: "cm-source-view" });
		const back = view.createEl("button", {
			cls: "cm-source-back",
			text: this.plugin.t("Show as diagram", "显示为图表", "図に戻る", "다이어그램으로 돌아가기"),
		});
		view.createEl("pre").createEl("code", { text: this.source });
		// 只读源码视图里的选区交给浏览器，避免鼠标按下时移动笔记光标。
		view.addEventListener("mousedown", (event) => event.stopPropagation());
		back.addEventListener("click", (event) => {
			event.stopPropagation();
			this.showingSource = false;
			stage.hidden = false;
			view.remove();
			if (this.zoomState.manual) {
				this.applyTransform();
			} else {
				this.applyFit();
			}
			menuButton.focus({ preventScroll: true });
		});
		this.showingSource = true;
		stage.after(view);
		stage.hidden = true;
		if (focus) {
			back.focus({ preventScroll: true });
		}
	}

	/**
	 * 让「双击展开」标签与当前设置、是否已展开过保持一致。
	 * 创建工具条与设置刷新共用这一处，标签才不会变成谎话（ADR 0002）。
	 */
	private syncViewerHint(): void {
		const toolbar = this.cardEl?.querySelector<HTMLElement>(".cm-toolbar");
		if (!toolbar) {
			return;
		}
		const existing = toolbar.querySelector<HTMLElement>(".cm-toolbar-hint");
		if (!shouldShowViewerHint(this.plugin.settings.doubleClickAction, viewerOpened(this.plugin.app))) {
			existing?.remove();
			return;
		}
		if (existing) {
			return;
		}
		const hint = createDiv({
			cls: "cm-toolbar-hint",
			text: this.plugin.t("Double-click the diagram to expand", "双击图表也能展开", "ダブルクリックで図を拡大表示できます", "다이어그램을 두 번 클릭하여 확대 보기"),
		});
		toolbar.insertBefore(hint, toolbar.firstChild);
	}

	/** 重建后把用户的手动缩放/平移放回原位；尺寸变了或没量到画布时交给 applyFit。 */
	private restoreManualView(rendered: RenderedDiagram, preserve: ManualView | null): boolean {
		if (!preserve || !this.canvasEl?.clientWidth) {
			return false;
		}
		if (rendered.width !== preserve.width || rendered.height !== preserve.height) {
			return false;
		}
		this.zoomState.manual = true;
		this.zoomState.zoom = preserve.zoom;
		this.zoomState.tx = preserve.tx;
		this.zoomState.ty = preserve.ty;
		this.applyTransform();
		return true;
	}

	/**
	 * 兜底：若 Obsidian 内置渲染器（或其它插件）在同一个块里渲染过，删掉它留下的容器，
	 * 保证只显示一张图。
	 */
	private removeStrayRenderers(): void {
		const own = this.containerEl.querySelector(":scope > .cm-block");
		const strays = Array.from(this.containerEl.children).filter(
			(child) => child !== own && (child.classList.contains("mermaid") || child.classList.contains("mermaid-error")),
		);
		for (const stray of strays) {
			stray.remove();
			this.plugin.warnAboutConflict();
		}
	}

	private bindDiagramImage(image: HTMLImageElement): void {
		this.plugin.suppressImagePreview(image);
		image.addEventListener("contextmenu", (event) => event.preventDefault());
	}

	private bindInteractions(canvas: HTMLDivElement): void {
		this.registerDomEvent(
			canvas,
			"wheel",
			(event: WheelEvent) => {
				if (!this.plugin.settings.wheelZoom || !(event.ctrlKey || event.metaKey)) {
					// 普通滚轮继续交给笔记正常滚动。
					return;
				}
				event.preventDefault();
				this.zoomAt(event.clientX, event.clientY, event.deltaY < 0 ? 1.1 : 1 / 1.1);
			},
			{ passive: false },
		);

		let dragging = false;
		let dragStartX = 0;
		let dragStartY = 0;
		let dragOriginX = 0;
		let dragOriginY = 0;

		this.registerDomEvent(canvas, "pointerdown", (event: PointerEvent) => {
			if (!this.plugin.settings.dragPan || event.button !== 0 || !this.isOverflowing()) {
				return;
			}
			dragging = true;
			dragStartX = event.clientX;
			dragStartY = event.clientY;
			dragOriginX = this.zoomState.tx;
			dragOriginY = this.zoomState.ty;
			canvas.setPointerCapture(event.pointerId);
			canvas.addClass("cm-grabbing");
			event.preventDefault();
		});

		this.registerDomEvent(canvas, "pointermove", (event: PointerEvent) => {
			if (!dragging) {
				return;
			}
			this.zoomState.tx = dragOriginX + (event.clientX - dragStartX);
			this.zoomState.ty = dragOriginY + (event.clientY - dragStartY);
			this.applyTransform();
		});

		const endDrag = (event: PointerEvent) => {
			if (!dragging) {
				return;
			}
			dragging = false;
			canvas.removeClass("cm-grabbing");
			try {
				canvas.releasePointerCapture(event.pointerId);
			} catch {
				// 指针捕获可能已经释放了。
			}
		};
		this.registerDomEvent(canvas, "pointerup", endDrag);
		this.registerDomEvent(canvas, "pointercancel", endDrag);

		this.registerDomEvent(canvas, "dblclick", (event: MouseEvent) => {
			const action = this.plugin.settings.doubleClickAction;
			if (action === "off") {
				return;
			}
			// 拦住冒泡：实时预览里卡片是嵌在 CodeMirror 中的部件，别让双击顺带在源码里选词。
			event.stopPropagation();
			if (action === "reset") {
				this.resetZoom();
				return;
			}
			this.openViewer();
		});
	}

	private observeResize(element: HTMLElement): void {
		this.resizeObserver?.disconnect();
		let lastWidth = 0;
		this.resizeObserver = new ResizeObserver((entries) => {
			const width = Math.round(entries[0]?.contentRect.width ?? 0);
			if (!width || Math.abs(width - lastWidth) < 1) {
				return;
			}
			lastWidth = width;
			window.requestAnimationFrame(() => {
				if (!this.canvasEl?.isConnected) {
					return;
				}
				if (this.zoomState.manual) {
					this.applyTransform();
				} else {
					this.applyFit();
				}
			});
		});
		this.resizeObserver.observe(element);
	}

	private scheduleFit(): void {
		const attempt = (retries: number): void => {
			window.requestAnimationFrame(() => {
				if (!this.canvasEl?.isConnected) {
					return;
				}
				if (!this.canvasEl.clientWidth && retries > 0) {
					window.setTimeout(() => attempt(retries - 1), 50);
					return;
				}
				this.removeStrayRenderers();
				this.applyFit();
			});
		};
		attempt(3);
	}

	/** 按块宽给卡片定尺寸；宽度还量不出来时返回 false。 */
	private applyFit(): boolean {
		const canvas = this.canvasEl;
		if (!canvas || !this.rendered) {
			return false;
		}
		const settings = this.plugin.settings;
		const containerWidth = canvas.clientWidth || this.containerEl.clientWidth;
		if (!containerWidth) {
			return false;
		}
		this.zoomState.manual = false;
		this.zoomState.tx = 0;
		this.zoomState.ty = 0;
		this.zoomState.zoom = computeFit({
			naturalW: this.rendered.width,
			naturalH: this.rendered.height,
			containerW: containerWidth,
			viewportH: window.innerHeight,
			mode: settings.fitMode,
			maxUpscale: settings.maxUpscale / 100,
			maxHeightRatio: settings.maxHeightVh / 100,
		});
		this.applyTransform();
		return true;
	}

	private applyTransform(): void {
		const canvas = this.canvasEl;
		const media = this.mediaEl;
		if (!canvas || !media || !this.rendered) {
			return;
		}
		const settings = this.plugin.settings;
		const zoom = this.zoomState.zoom;
		const displayWidth = Math.max(1, Math.round(this.rendered.width * zoom));
		const displayHeight = Math.max(1, Math.round(this.rendered.height * zoom));
		const maxHeight = Math.max((window.innerHeight * settings.maxHeightVh) / 100, 120);

		canvas.style.height = `${Math.round(clamp(displayHeight, 60, maxHeight))}px`;
		this.clampPan();
		media.style.width = `${displayWidth}px`;
		media.style.height = `${displayHeight}px`;
		media.style.transform = `translate(${Math.round(this.zoomState.tx)}px, ${Math.round(this.zoomState.ty)}px)`;
		this.updateZoomBadge();
	}

	private clampPan(): void {
		const canvas = this.canvasEl;
		if (!canvas?.clientWidth || !this.rendered) {
			return;
		}
		const displayWidth = this.rendered.width * this.zoomState.zoom;
		const displayHeight = this.rendered.height * this.zoomState.zoom;
		const maxX = Math.max(0, (displayWidth - canvas.clientWidth) / 2);
		const maxY = Math.max(0, (displayHeight - canvas.clientHeight) / 2);
		this.zoomState.tx = clamp(this.zoomState.tx, -maxX, maxX);
		this.zoomState.ty = clamp(this.zoomState.ty, -maxY, maxY);
	}

	private isOverflowing(): boolean {
		const canvas = this.canvasEl;
		if (!canvas || !this.rendered) {
			return false;
		}
		const displayWidth = this.rendered.width * this.zoomState.zoom;
		const displayHeight = this.rendered.height * this.zoomState.zoom;
		return displayWidth > canvas.clientWidth + 1 || displayHeight > canvas.clientHeight + 1;
	}

	private zoomAt(clientX: number, clientY: number, factor: number): void {
		const canvas = this.canvasEl;
		if (!canvas) {
			return;
		}
		const rect = canvas.getBoundingClientRect();
		const centerX = clientX - rect.left - rect.width / 2;
		const centerY = clientY - rect.top - rect.height / 2;

		const oldZoom = this.zoomState.zoom;
		const newZoom = clamp(oldZoom * factor, MIN_SCALE, MAX_SCALE);
		if (newZoom === oldZoom) {
			return;
		}
		const ratio = newZoom / oldZoom;
		this.zoomState.tx = centerX - (centerX - this.zoomState.tx) * ratio;
		this.zoomState.ty = centerY - (centerY - this.zoomState.ty) * ratio;
		this.zoomState.zoom = newZoom;
		this.zoomState.manual = true;
		this.applyTransform();
	}

	private resetZoom(): void {
		this.applyFit();
	}

	private updateZoomBadge(): void {
		const badge = this.zoomBadgeEl;
		if (!badge) {
			return;
		}
		if (!this.zoomState.manual) {
			badge.addClass("cm-hidden");
			return;
		}
		badge.removeClass("cm-hidden");
		badge.setText(`${Math.round(this.zoomState.zoom * 100)}%`);
	}

	private openViewer(): void {
		if (!this.rendered) {
			return;
		}
		// 展开过一次就算学会了：把各张卡片上的「双击展开」标签一起撤掉，之后只剩工具条按钮。
		markViewerOpened(this.plugin.app);
		this.plugin.dismissViewerHints();
		new DiagramViewerModal(this.plugin.app, this.plugin, {
			rendered: this.rendered,
			background: this.plugin.settings.pngBackground === "theme" ? themeCanvasColor(this.theme) : null,
			canvas: themeCanvasColor(this.theme),
			source: this.source,
		}).open();
	}

	/** 撤掉本卡片上的「双击展开」教学标签。 */
	dismissViewerHint(): void {
		this.cardEl?.querySelector(".cm-toolbar-hint")?.remove();
	}

	private bundle(): ExportBundle | null {
		if (!this.rendered) {
			return null;
		}
		return {
			rendered: this.rendered,
			background: this.plugin.settings.pngBackground === "theme" ? themeCanvasColor(this.theme) : null,
			source: this.source,
		};
	}

	private async exportPng(): Promise<void> {
		const bundle = this.bundle();
		if (!bundle) {
			return;
		}
		await exportDiagramPng(bundle, this.plugin.settings.pngScale, this.plugin.language);
	}

	private async exportSvg(): Promise<void> {
		const bundle = this.bundle();
		if (!bundle) {
			return;
		}
		await exportDiagramSvg(bundle, this.plugin.language);
	}

	private async copyImage(): Promise<void> {
		const bundle = this.bundle();
		if (!bundle) {
			return;
		}
		await copyDiagramPng(bundle, this.plugin.settings.pngScale, this.plugin.language);
	}

	private async copySource(): Promise<void> {
		await copyDiagramSource(this.source, this.plugin.language);
	}

	/** `pele` 为 true 表示这次失败的是 Pele 渲染，标题与提示都换成对应的说法。 */
	private showError(error: unknown, pele: boolean): void {
		// Pele 下没有公式渲染器：给一句能照做的提示，而不是把引擎的报错原样贴出来。
		const mathUnsupported = error instanceof PeleMathUnsupportedError;
		// mermaid 13 的 MermaidError.message 是多行 code frame；错误卡片只用单行 shortMessage
		// （诊断细节仍可展开源码定位），避免把卡片撑高。
		const shortMessage =
			error instanceof Error
				? (error as unknown as { shortMessage?: unknown }).shortMessage
				: undefined;
		const message = mathUnsupported
			? this.plugin.t(
					"Pele cannot render math formulas.",
					"Pele 布局暂不支持数学公式。",
					"Pele は数式を描画できません。",
					"Pele는 수식을 렌더링할 수 없습니다.",
				)
			: typeof shortMessage === "string" && shortMessage !== ""
				? shortMessage
				: error instanceof Error
					? error.message
					: String(error);
		this.layoutMenu?.hide();
		this.containerEl.empty();
		this.plugin.releaseMenu(this.closeMenu);
		this.resizeObserver?.disconnect();
		this.resizeObserver = null;
		this.cardEl = null;
		this.canvasEl = null;
		this.mediaEl = null;
		this.zoomBadgeEl = null;
		this.menuEl = null;

		const wrap = this.containerEl.createDiv({ cls: "cm-block" });
		const card = wrap.createDiv({ cls: "cm-card cm-error" });
		card.createDiv({
			cls: "cm-error-title",
			text: pele
				? this.plugin.t("Pele render failed", "Pele 渲染失败", "Pele の描画に失敗しました", "Pele 렌더링에 실패했습니다")
				: this.plugin.t("Mermaid render failed", "Mermaid 渲染失败", "Mermaid の描画に失敗しました", "Mermaid 렌더링에 실패했습니다"),
		});
		card.createDiv({ cls: "cm-error-message", text: message });
		const actions = card.createDiv({ cls: "cm-error-actions" });
		const addAction = (label: string, click: (button: HTMLButtonElement) => void) => {
			const button = actions.createEl("button", { text: label, attr: { type: "button" } });
			button.addEventListener("click", (event) => {
				event.stopPropagation();
				click(button);
			});
		};
		const identity = this.identity;
		if (identity) {
			addAction(this.plugin.t("Change layout", "切换布局", "レイアウトを変更", "레이아웃 변경"), (button) => {
				this.showLayoutMenu(identity, button);
			});
		}
		addAction(this.plugin.t("Retry", "重试", "再試行", "다시 시도"), (button) => {
			button.disabled = true;
			void this.refresh(true);
		});
		addAction(this.plugin.t("Copy source", "复制源码", "ソースコードをコピー", "소스 코드 복사"), () => void this.copySource());

		const details = card.createEl("details", { cls: "cm-error-details" });
		details.createEl("summary", { text: this.plugin.t("Show source", "查看源码", "ソースを確認", "소스 보기") });
		details.createEl("pre", { text: this.source });
		if (this.editSource) {
			addAction(this.plugin.t("Edit source", "编辑源码", "ソースコードを編集", "소스 코드 편집"), () => {
				if (!this.editSource?.()) {
					details.open = true;
				}
			});
		}

		if (!this.plugin.warnedAboutRenderFailure) {
			this.plugin.warnedAboutRenderFailure = true;
			new Notice(
				this.plugin.t(
					"Clean Mermaid: a diagram failed to render — see the block for details.",
					"Clean Mermaid：有图表渲染失败，详见该图表。",
					"Clean Mermaid: 図を描画できませんでした。詳細は該当ブロックをご確認ください。",
					"Clean Mermaid: 다이어그램을 렌더링하지 못했습니다. 자세한 내용은 해당 블록을 확인하세요.",
				),
			);
		}
	}
}
