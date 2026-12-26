import mermaid, { type ExtensionPlugin } from "mermaid";
import { elkLayouts } from "@mermaid-js/layout-elk";
import { diamond } from "@mermaid-js/shared/shapes/basic";
import type { Pads } from "@mermaid-js/shared/shapes/kit";
import { decisionBox } from "./decision-shape";
import type { RenderEngine, RenderRequest, RenderedDiagram } from "./render-engine";
import { createSerialQueue } from "./serial-queue";
import { normalizeSvg } from "./svg-utils";
import { SYSTEM_FONT_STACK, themeIdentity } from "./themes";

/**
 * mermaid 实现。**这是唯一直接 import `mermaid` 的文件**，上层（卡片 / 导出 / 查看器）
 * 只依赖 `./render-engine` 的契约，不依赖这里。
 *
 * 换渲染器的方案与实测依据见 docs/pele-migration.md；本文件就是那一次替换要动的单点。
 */

let initPromise: Promise<void> | null = null;
let renderSeq = 0;

/**
 * 判断节点菱形走哪套几何。
 *
 * mermaid 13 的 flowchart 形状表把几何拆成纯对象（`@mermaid-js/shared/shapes/basic` 的
 * `diamond`），`size(tw, th, pads)` 返回包围盒 `{ w, h, dy }`，顶点与连线内缩都按最终
 * W×H 现算。所以这里只包 `diamond.size`：紧凑模式下按 `decisionBox` 给扁菱形的包围盒，
 * 其余交给原实现。补丁打在插件自己打包进 main.js 的那份副本上，官方 mermaid 不受影响。
 *
 * 门控条件：设置项为 compact、这次用的是插件主题（非 plain）。plain 的定义是「Obsidian
 * 默认会显示的样子」，正方形菱形也算样子的一部分。
 *
 * 形状的 `size()` 拿不到这次请求的对象，只能靠模块变量递话，所以「赋值 + 渲染」必须
 * 整段落在串行队列的同一段里：否则并发请求会互相覆盖，结果还会以各自的键写进缓存。
 */
const PLUGIN_THEME_ID = "base";

let compactDecisionShapeActive = false;
let decisionShapeInstalled = false;

interface MutableDiamondShape {
	size: (labelWidth: number, labelHeight: number, pads: Pads) => ReturnType<typeof diamond.size>;
}

function installCompactDecisionShape(): void {
	if (decisionShapeInstalled) {
		return;
	}
	decisionShapeInstalled = true;

	const target = diamond as unknown as MutableDiamondShape;
	const original = target.size;
	target.size = (labelWidth, labelHeight, pads) => {
		if (!compactDecisionShapeActive) {
			return original(labelWidth, labelHeight, pads);
		}
		const box = decisionBox(labelWidth, labelHeight, pads.pad);
		return { w: box.width, h: box.height, dy: 0 };
	};
}

const renderQueue = createSerialQueue();

interface RenderOutcome {
	svg: string;
	warnings: readonly { code?: string }[];
	mermaidLayout: RenderedDiagram["mermaidLayout"];
}

let observedLayout: { id: string; value?: RenderedDiagram["mermaidLayout"] } | undefined;

// 从实际渲染拿到合并后的布局配置；源码自带的 init 指令可以覆盖插件注入的布局。
const readLayout: ExtensionPlugin = {
	kind: "extension",
	id: "cm-read-layout",
	postLayout(laidOut, context) {
		// 只读外层图表。嵌套图表也会调用同一个钩子。
		if (observedLayout?.id === context.idPrefix) {
			observedLayout.value = laidOut.kind === "graph"
				? { kind: "graph", name: String(context.config.layout), found: context.layoutFound === true }
				: { kind: "custom" };
		}
		return laidOut;
	},
};

function renderWithDecisionShape(
	request: RenderRequest,
	id: string,
	code: string,
): Promise<RenderOutcome> {
	return renderQueue(async () => {
		const previous = compactDecisionShapeActive;
		compactDecisionShapeActive =
			request.decisionShape === "compact" && !request.plain && request.theme !== null;
		observedLayout = { id };
		try {
			const result = await mermaid.render(id, code);
			return { svg: result.svg, warnings: result.warnings ?? [], mermaidLayout: observedLayout.value };
		} finally {
			observedLayout = undefined;
			compactDecisionShapeActive = previous;
		}
	});
}

async function initializeRuntime(): Promise<void> {
	// ELK 在 v13 是独立布局包：必须先注册，否则选 elk 的图会静默回落内置 layered。
	await mermaid.registerPlugins([elkLayouts, readLayout]);
	installCompactDecisionShape();
	mermaid.initialize({
		startOnLoad: false,
		// Pele 移除了宿主的信任提示，插件自带的 Mermaid 仍需要净化输出；v13 默认即 strict，显式保留口径。
		securityLevel: "strict",
		suppressErrorRendering: true,
		logLevel: "fatal",
		theme: "base",
		fontFamily: SYSTEM_FONT_STACK,
		flowchart: {
			curve: "basis",
			padding: 12,
			nodeSpacing: 45,
			rankSpacing: 50,
		},
		sequence: { useMaxWidth: true },
		gantt: { useMaxWidth: true },
	});
}

function ensureInitialized(): Promise<void> {
	if (!initPromise) {
		initPromise = initializeRuntime().catch((error: unknown) => {
			// 注册/初始化失败不缓存半成品，下一次渲染可以重试。
			initPromise = null;
			throw error;
		});
	}
	return initPromise;
}

/**
 * v13 已移除指令里的 `look` 与 `flowchart.htmlLabels`。`themeVariables` 在源码指令里会被
 * 白名单清洗：值只能由数字、字母、空格、引号、#%(),.; 组成，`-apple-system…` 这种字体栈
 * 会因连字符**静默清空**并反过来覆盖顶层字体设置。所以字体统一走 `initialize` 的
 * `fontFamily`，这里不再把主题里的 `fontFamily` 塞进 `themeVariables`。
 */
function themeVariablesForMermaid(variables: Record<string, unknown>): Record<string, unknown> {
	const { fontFamily: _fontFamily, ...rest } = variables;
	return rest;
}

function buildInitConfig(request: RenderRequest): Record<string, unknown> {
	const init: Record<string, unknown> = {};

	if (request.plain || !request.theme) {
		// mermaid 13 的 default / dark 是全新主题；v12 的默认观感改名为 classic / classic-dark，
		// plain 模式沿用后者，与「Obsidian 原生外观」口径保持一致。
		init.theme = request.plain && isDarkDocument() ? "classic-dark" : "classic";
		init.layout = "dagre";
		return init;
	}

	init.theme = PLUGIN_THEME_ID;
	init.themeVariables = themeVariablesForMermaid(request.theme.variables);
	init.layout = request.layout;

	// 官方默认的 120 会把所有节点夹成等宽、并把长标签折行；改成贴着文字量尺寸。
	// `wrappingWidth` 是 max-width 而非固定宽，调大只会让长标签晚一点折，不会撑宽短节点。
	init.state = { minNodeWidth: 0, wrappingWidth: 400 };
	// v13 的 ELK 会把路由点再喂给 flowchart.curve 插值：全局 initialize 里的 `basis` 会把 v12 ELK
	// 原本「正交折线 + 小圆角」画成大圆弧（C 三次贝塞尔）。ELK 下单独注入 v13 默认的 `rounded`：
	// 正交折线 + 半径 5 的小圆角弧（A5,5），与 v12 观感一致；`stepAfter` 会重排拐点位置、让边标签
	// 脱离连线悬空，不能用。用户自己的指令排在后面，仍可覆盖。
	init.flowchart =
		request.layout === "elk"
			? { minNodeWidth: 0, wrappingWidth: 400, curve: "rounded" }
			: { minNodeWidth: 0, wrappingWidth: 400 };

	if (request.layout === "elk") {
		const elk: Record<string, unknown> = {};
		if (request.elkMergeEdges === "on") {
			elk.mergeEdges = true;
		} else if (request.elkMergeEdges === "off") {
			elk.mergeEdges = false;
		}
		if (request.elkNodePlacement !== "default") {
			elk.nodePlacementStrategy = request.elkNodePlacement;
		}
		if (Object.keys(elk).length > 0) {
			init.elk = elk;
		}
	}
	return init;
}

function isDarkDocument(): boolean {
	return document.body.classList.contains("theme-dark");
}

/**
 * 把我们的配置作为 `%%{init: ...}%%` 指令注入。
 *
 * 为什么用指令而不是 YAML frontmatter：
 * mermaid 会先合并所有 init 指令（后出现的胜出），再叠在 frontmatter 配置之上，
 * 所以指令是唯一不会和用户自己的 frontmatter 冲突的注入点 ——
 * 而且用户自己写的指令仍然压得过我们这条。
 */
function injectInitDirective(source: string, init: Record<string, unknown>): string {
	const directive = `%%{init: ${JSON.stringify(init)}}%%`;
	const lines = source.split(/\r?\n/);

	// 用户的 frontmatter 保持在最前，指令插在它的结束标记之后。
	if (/^\s*---\s*$/.test(lines[0] ?? "")) {
		for (let i = 1; i < lines.length; i++) {
			if (/^\s*---\s*$/.test(lines[i])) {
				lines.splice(i + 1, 0, directive);
				return lines.join("\n");
			}
		}
	}
	return `${directive}\n${source}`;
}

/** 给 SVG 根节点强制写上像素尺寸、剥掉 `max-width`、补齐 xmlns（实现在 `svg-utils`）。 */

const cache = new Map<string, RenderedDiagram>();
const CACHE_LIMIT = 100;

function cacheKey(request: RenderRequest): string {
	// plain 模式会把当前文档外观烘进 SVG（见 buildInitConfig），所以外观要进 key ——
	// 否则切换明暗时会重放出另一套样子。
	return [
		request.plain ? `plain:${isDarkDocument() ? "dark" : "light"}` : themeIdentity(request.theme),
		request.layout,
		request.elkMergeEdges,
		request.elkNodePlacement,
		request.decisionShape,
		request.code,
	].join("\u0000");
}

/**
 * 同步查缓存。
 *
 * 要把图表放进编辑器已测量过的 DOM 的调用方，必须让结果和 DOM 写入落在同一帧 ——
 * await 渲染会让块在 CodeMirror 记下高度之后才变高，从而触发视图重新测量
 * （滚动时笔记会明显跳动）。
 */
export function peekRendered(request: RenderRequest): RenderedDiagram | null {
	const key = cacheKey(request);
	const cached = cache.get(key);
	if (!cached) {
		return null;
	}
	// 刷新 LRU 位置。
	cache.delete(key);
	cache.set(key, cached);
	return cached;
}

/**
 * 请求了 ELK 却收到 `ELK_NOT_INSTALLED` 说明布局插件没注册成功 —— v13 会静默回落内置
 * `layered`，只有 warnings 里记一笔；错误卡片比静默错图好排查。其它警告（如
 * `HTML_NOT_RENDERED` / `MATH_NOT_RENDERED`）不阻断渲染：本插件不引对应可选插件。
 */
function assertRequestedLayoutAvailable(
	request: RenderRequest,
	warnings: readonly { code?: string }[],
): void {
	if (request.layout !== "elk") {
		return;
	}
	if (warnings.some((warning) => warning.code === "ELK_NOT_INSTALLED")) {
		throw new Error("ELK layout is not available: @mermaid-js/layout-elk is not registered.");
	}
}

export async function renderDiagram(request: RenderRequest): Promise<RenderedDiagram> {
	await ensureInitialized();

	const cached = peekRendered(request);
	if (cached) {
		return cached;
	}

	const key = cacheKey(request);
	const id = `cm-${++renderSeq}-${Date.now().toString(36)}`;
	const code = injectInitDirective(request.code, buildInitConfig(request));
	const outcome = await renderWithDecisionShape(request, id, code);
	assertRequestedLayoutAvailable(request, outcome.warnings);

	const normalized = { ...normalizeSvg(outcome.svg), mermaidLayout: outcome.mermaidLayout };
	cache.set(key, normalized);
	while (cache.size > CACHE_LIMIT) {
		const oldest = cache.keys().next().value;
		if (oldest === undefined) {
			break;
		}
		cache.delete(oldest);
	}
	return normalized;
}

/** `./render-engine` 契约的 mermaid 实现。上层通过 `./renderer` 拿到它。 */
export const mermaidEngine: RenderEngine = {
	peek: peekRendered,
	render: renderDiagram,
};
