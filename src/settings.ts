import { App, PluginSettingTab, Setting, type SettingDefinitionItem } from "obsidian";
import type CleanMermaidPlugin from "./main";
import type { LanguageSetting, Translation } from "./i18n";
import type { LayoutEngine } from "./layout";
import { normalizeFitMode, type FitMode } from "./fit";
import {
	BUILTIN_THEMES,
	BUILTIN_THEME_PAIRS,
	allThemes,
	clearThemeReferences,
	findTheme,
	findThemePair,
	migrateThemeSettings,
	parseThemeVariables,
	stringifyThemeVariables,
	themeFamilyForSettings,
} from "./themes";
import { unmappedThemeFields } from "./pele-theme";

export type ElkMergeEdges = "default" | "on" | "off";
export type ElkNodePlacement =
	| "default"
	| "NETWORK_SIMPLEX"
	| "BRANDES_KOEPF"
	| "LINEAR_SEGMENTS"
	| "SIMPLE";
export type PngScale = 1 | 2 | 3;
export type PngBackground = "theme" | "transparent";
export type ToolbarMode = "hover" | "always";
/** 双击图表做什么：展开查看（默认）、复位缩放，或不做任何响应。 */
export type DoubleClickAction = "viewer" | "reset" | "off";
/** 判断节点（`{}`）菱形的画法：贴着文字量的扁菱形，或 mermaid 内置的正方形。 */
export type DecisionShape = "compact" | "native";

export interface CustomTheme {
	id: string;
	name: string;
	dark: boolean;
	variables: Record<string, unknown>;
}

export interface CleanMermaidSettings {
	/** 插件绘制的所有界面文案使用的语言。 */
	language: LanguageSetting;
	/** Obsidian 浅色外观下使用的主题；开启跟随时与 darkThemeId 组成一个内置主题系列。 */
	lightThemeId: string;
	/** Obsidian 深色外观下使用的主题。 */
	darkThemeId: string;
	/** 跟随 Obsidian 明暗自动使用所选主题系列的浅 / 深版本；关闭后可分别指定。 */
	followAppearance: boolean;

	/** 默认布局：没有单独选布局的图都用它。字段名是历史遗留，别改 —— 它是存档里的键。 */
	layoutEngine: LayoutEngine;
	/** 各张图单独选的布局，按笔记路径与图表 id 记。 */
	diagramLayouts: Record<string, Record<string, LayoutEngine>>;
	elkMergeEdges: ElkMergeEdges;
	elkNodePlacement: ElkNodePlacement;

	fitMode: FitMode;
	/** 放大上限，单位是百分比（120 = 120%）。 */
	maxUpscale: number;
	/** 图表最大高度，占视口高度的百分比。 */
	maxHeightVh: number;

	wheelZoom: boolean;
	dragPan: boolean;
	toolbarMode: ToolbarMode;
	doubleClickAction: DoubleClickAction;

	enableRendering: boolean;
	imageify: boolean;
	enableDirectives: boolean;
	decisionShape: DecisionShape;

	pngScale: PngScale;
	pngBackground: PngBackground;

	customThemes: CustomTheme[];
}

export const DEFAULT_SETTINGS: CleanMermaidSettings = {
	language: "auto",

	lightThemeId: "clean-light",
	darkThemeId: "clean-dark",
	followAppearance: true,

	layoutEngine: "elk",
	diagramLayouts: {},
	elkMergeEdges: "default",
	elkNodePlacement: "default",

	fitMode: "contain",
	maxUpscale: 120,
	maxHeightVh: 100,

	wheelZoom: true,
	dragPan: true,
	toolbarMode: "hover",
	doubleClickAction: "viewer",

	enableRendering: true,
	imageify: true,
	enableDirectives: true,
	decisionShape: "compact",

	pngScale: 2,
	pngBackground: "theme",

	customThemes: [],
};

/** 旧版本写入、现已移除的字段，只在迁移时出现。 */
type LegacySettings = CleanMermaidSettings & { doubleClickReset?: boolean; fixedThemeId?: string };

/**
 * 把早期版本写入的配置映射到当前的结构，改名、换开关之后已保存的设置仍可继续使用。
 * 有内容被改写时返回 true。
 */
export function migrateSettings(settings: CleanMermaidSettings): boolean {
	let changed = migrateThemeSettings(settings);
	const legacy = settings as LegacySettings;
	const fitMode = normalizeFitMode(settings.fitMode);
	if (settings.fitMode !== fitMode) {
		settings.fitMode = fitMode;
		changed = true;
	}

	// 旧的布尔开关只表达「双击要不要复位缩放」。关掉它的用户是不想让双击有任何动作，
	// 保留这个意图；开着的人拿新默认值（双击展开），这正是这次改动要送出去的能力。
	if (typeof legacy.doubleClickReset === "boolean") {
		if (!legacy.doubleClickReset) {
			settings.doubleClickAction = "off";
		}
		delete legacy.doubleClickReset;
		changed = true;
	}
	return changed;
}

type Translate = (...messages: Translation) => string;

export class CleanMermaidSettingTab extends PluginSettingTab {
	private readonly plugin: CleanMermaidPlugin;
	/** 「新增自定义主题」的模板选择只是界面临时状态，不入库。 */
	private themeTemplate = BUILTIN_THEMES[0].id;

	constructor(app: App, plugin: CleanMermaidPlugin) {
		super(app, plugin);
		this.plugin = plugin;
	}

	getControlValue(key: string): unknown {
		if (key === "pngScale") {
			return String(this.plugin.settings.pngScale);
		}
		return this.plugin.settings[key as keyof CleanMermaidSettings];
	}

	/**
	 * 必须覆写：基类的实现是直接往 `plugin.settings` 上写再 `saveData`，绕开了
	 * `updateSettings()`，而落盘之后还要重绘所有已渲染的卡片。
	 */
	async setControlValue(key: string, value: unknown): Promise<void> {
		if (key === "pngScale") {
			await this.plugin.updateSettings({ pngScale: Number(value) as PngScale });
		} else if (key === "followAppearance") {
			if (value === true) {
				const pair = themeFamilyForSettings(this.plugin.settings);
				await this.plugin.updateSettings({
					followAppearance: true,
					lightThemeId: pair.light,
					darkThemeId: pair.dark,
				});
			} else {
				await this.plugin.updateSettings({ followAppearance: false });
			}
			// 浅色 / 深色下拉框随开关展开或收起，声明式定义得重建。
			this.update();
			return;
		} else {
			await this.plugin.updateSettings({ [key]: value });
		}
		if (key === "language") {
			// 面板自己的文案也要跟着换，声明式定义得重建。
			this.update();
		}
	}

	getSettingDefinitions(): SettingDefinitionItem[] {
		const t: Translate = (...messages) => this.plugin.t(...messages);
		const themeOptions = this.themeOptions(t);

		return [
			{
				name: t("Language", "语言", "言語", "언어"),
				desc: t(
					"Language used by every string this plugin draws — card toolbar, menus and notices. “Auto” follows Obsidian's interface language.",
					"本插件所有界面文案使用的语言，包括卡片工具条、菜单与提示；“自动”跟随 Obsidian 的界面语言。",
					"カードのツールバー、メニュー、通知など、プラグインの表示言語です。「自動」は Obsidian の表示言語に従います。",
					"카드 도구 모음, 메뉴, 알림 등에 사용할 언어입니다. ‘자동’은 Obsidian의 표시 언어를 따릅니다.",
				),
				control: {
					type: "dropdown",
					key: "language",
					options: {
						auto: t("Auto (follow Obsidian)", "自动（跟随 Obsidian）", "自動（Obsidian に従う）", "자동(Obsidian 설정 따르기)"),
						en: "English",
						zh: "简体中文",
						ja: "日本語",
						ko: "한국어",
					},
				},
			},
			{
				type: "group",
				heading: t("Appearance", "外观", "外観", "모양"),
				items: [
					{
						name: t("Theme", "主题", "テーマ", "테마"),
						desc: t(
							"Built-in theme family. Light and dark modes use the matching light and dark versions.",
							"内置主题系列；浅色与深色模式分别使用该系列对应的浅色与深色版本。",
							"組み込みテーマの系統です。ライトモードとダークモードで、それぞれ対応するライト版・ダーク版を使います。",
							"기본 제공 테마 계열입니다. 라이트 모드와 다크 모드에서 각각 대응하는 라이트·다크 버전을 사용합니다.",
						),
						visible: () => this.plugin.settings.followAppearance,
						render: (setting: Setting) => {
							setting.addDropdown((dropdown) => {
								for (const pair of BUILTIN_THEME_PAIRS) {
									dropdown.addOption(pair.id, pair.name);
								}
								dropdown.setValue(themeFamilyForSettings(this.plugin.settings).id);
								dropdown.onChange(async (value) => {
									const pair = findThemePair(value);
									if (!pair) {
										return;
									}
									await this.plugin.updateSettings({ lightThemeId: pair.light, darkThemeId: pair.dark });
								});
							});
						},
					},
					{
						name: t("Follow Obsidian appearance", "跟随 Obsidian 明暗", "Obsidian の外観に従う", "Obsidian 모양 따르기"),
						desc: t(
							"Follow Obsidian's light/dark mode automatically using the selected theme family. Turn off to choose the light and dark themes separately.",
							"随 Obsidian 明暗自动使用所选主题系列的浅色 / 深色版本；关闭后可分别指定浅色与深色模式主题。",
							"Obsidian のライト・ダークに合わせて、選んだテーマ系統のライト版・ダーク版を自動で使います。オフにすると、ライト用とダーク用のテーマを個別に選べます。",
							"Obsidian의 라이트·다크 모드에 맞춰 선택한 테마 계열의 라이트·다크 버전을 자동으로 사용합니다. 끄면 라이트용과 다크용 테마를 각각 선택할 수 있습니다.",
						),
						control: { type: "toggle", key: "followAppearance" },
					},
					{
						name: t("Light appearance theme", "浅色模式主题", "ライトモードのテーマ", "라이트 모드 테마"),
						desc: t(
							"Theme used while Obsidian is in light mode. Shown when “Follow Obsidian appearance” is off.",
							"Obsidian 处于浅色模式时使用的主题；关闭「跟随 Obsidian 明暗」后显示。",
							"Obsidian がライトモードのときに使うテーマです。「Obsidian の外観に従う」をオフにすると表示されます。",
							"Obsidian이 라이트 모드일 때 사용할 테마입니다. ‘Obsidian 모양 따르기’를 끄면 표시됩니다.",
						),
						visible: () => !this.plugin.settings.followAppearance,
						control: { type: "dropdown", key: "lightThemeId", options: themeOptions },
					},
					{
						name: t("Dark appearance theme", "深色模式主题", "ダークモードのテーマ", "다크 모드 테마"),
						desc: t(
							"Theme used while Obsidian is in dark mode. Shown when “Follow Obsidian appearance” is off.",
							"Obsidian 处于深色模式时使用的主题；关闭「跟随 Obsidian 明暗」后显示。",
							"Obsidian がダークモードのときに使うテーマです。「Obsidian の外観に従う」をオフにすると表示されます。",
							"Obsidian이 다크 모드일 때 사용할 테마입니다. ‘Obsidian 모양 따르기’를 끄면 표시됩니다.",
						),
						visible: () => !this.plugin.settings.followAppearance,
						control: { type: "dropdown", key: "darkThemeId", options: themeOptions },
					},
				],
			},
			{
				type: "group",
				heading: t("Layout", "布局", "レイアウト", "레이아웃"),
				items: [
					{
						name: t("Default layout", "默认布局", "既定のレイアウト", "기본 레이아웃"),
						desc: t(
							"Layout used by diagrams that do not pick their own. ELK gives cleaner layouts for complex flowcharts, Dagre is the classic mermaid engine, and Pele is the renderer built into Obsidian 1.15+.",
							"没有单独选布局的图使用的布局。ELK 对复杂流程图排布更清晰，Dagre 是 mermaid 的经典引擎，Pele 是 Obsidian 1.15+ 内置的渲染器。",
							"図が個別に選んでいないときに使うレイアウトです。ELK は複雑なフローチャートを見やすく配置し、Dagre は従来の Mermaid のエンジン、Pele は Obsidian 1.15 以降に内蔵されたレンダラーです。",
							"다이어그램이 개별적으로 선택하지 않았을 때 사용하는 레이아웃입니다. ELK는 복잡한 순서도를 보기 쉽게 배치하고, Dagre는 Mermaid의 기존 엔진이며, Pele는 Obsidian 1.15 이상에 내장된 렌더러입니다.",
						),
						control: {
							type: "dropdown",
							key: "layoutEngine",
							options: this.layoutOptions(t),
						},
					},
					{
						type: "page",
						name: t("ELK options", "ELK 专属", "ELK 専用", "ELK 전용"),
						desc: t(
							"Edge merging and node placement. Only affects diagrams rendered with ELK.",
							"合并连线与节点排布策略，仅影响按 ELK 渲染的图。",
							"エッジの統合とノードの配置方式です。ELK で描画される図にのみ影響します。",
							"에지 합치기와 노드 배치 방식입니다. ELK로 렌더링되는 다이어그램에만 적용됩니다.",
						),
						items: [
							{
								name: t("ELK: merge edges", "ELK：合并连线", "ELK：エッジをまとめる", "ELK: 연결선 합치기"),
								desc: t(
									"Merge edges that connect the same node pair. “Mermaid default” leaves the engine's own setting untouched.",
									"合并连接同一对节点的多条连线；选「Mermaid 默认」则不改动引擎自带设置。",
									"同じノードの組を結ぶエッジをまとめます。「Mermaid の既定値」を選ぶと、エンジンの設定に従います。",
									"같은 노드 쌍을 잇는 연결선을 합칩니다. ‘Mermaid 기본값’을 선택하면 엔진 설정을 따릅니다.",
								),
								control: {
									type: "dropdown",
									key: "elkMergeEdges",
									options: {
										default: t("Mermaid default", "Mermaid 默认", "Mermaid の既定値", "Mermaid 기본값"),
										on: t("Merge edges", "合并", "エッジをまとめる", "연결선 합치기"),
										off: t("Keep separate", "保持分开", "エッジを分ける", "연결선 따로 표시"),
									},
								},
							},
							{
								name: t("ELK: node placement strategy", "ELK：节点排布策略", "ELK：ノードの配置方式", "ELK: 노드 배치 방식"),
								desc: t(
									"Node ordering strategy used by the layered ELK algorithm.",
									"ELK 分层算法使用的节点排序策略。",
									"ELK の階層型アルゴリズムがノードを配置する方式です。",
									"ELK 계층형 알고리즘이 노드를 배치하는 방식입니다.",
								),
								control: {
									type: "dropdown",
									key: "elkNodePlacement",
									options: {
										default: t("Mermaid default", "Mermaid 默认", "Mermaid の既定値", "Mermaid 기본값"),
										NETWORK_SIMPLEX: t("Network simplex", "网络单纯形", "ネットワーク単体法", "네트워크 심플렉스"),
										BRANDES_KOEPF: "Brandes–Koepf",
										LINEAR_SEGMENTS: t("Linear segments", "线性分段", "線分方式", "선형 구간"),
										SIMPLE: t("Simple", "简单", "シンプル", "단순"),
									},
								},
							},
						],
					},
					{
						name: t("Auto-fit", "自适应方式", "自動調整", "자동 맞춤"),
						desc: t(
							"Fit scales diagrams to the pane width and height limit. Natural size only shrinks diagrams that exceed the height limit.",
							"「适应宽高」按分栏宽度和高度上限缩放；「原始尺寸」只在超过高度上限时缩小。",
							"「幅と高さに合わせる」はペインの幅と高さの上限に合わせます。「元のサイズ」は高さの上限を超えたときだけ縮小します。",
							"‘너비와 높이에 맞춤’은 창 너비와 높이 제한에 맞춥니다. ‘원본 크기’는 높이 제한을 넘을 때만 축소합니다.",
						),
						control: {
							type: "dropdown",
							key: "fitMode",
							options: {
								contain: t("Fit width and height", "适应宽高", "幅と高さに合わせる", "너비와 높이에 맞춤"),
								raw: t("Natural size", "原始尺寸", "元のサイズ", "원본 크기"),
							},
						},
					},
					{
						name: t("Maximum upscale", "最大放大倍率", "最大拡大率", "최대 확대 배율"),
						desc: t(
							"Upper limit for auto-fit upscaling, so small diagrams stay readable but not oversized.",
							"自适应放大的上限，避免小图被放得过大。",
							"自動調整での拡大率の上限です。小さな図が大きくなりすぎるのを防ぎます。",
							"자동 맞춤의 최대 확대 배율입니다. 작은 다이어그램이 지나치게 커지는 것을 방지합니다.",
						),
						control: { type: "slider", key: "maxUpscale", min: 100, max: 300, step: 10 },
					},
					{
						name: t("Maximum height", "最大高度", "最大の高さ", "최대 높이"),
						desc: t(
							"Tall diagrams are capped to this share of the viewport height.",
							"过高的图表最多占用视口高度的这个比例。",
							"縦長の図が表示領域の高さに占める割合の上限です。",
							"세로로 긴 다이어그램이 표시 영역의 높이를 차지할 수 있는 최대 비율입니다.",
						),
						control: { type: "slider", key: "maxHeightVh", min: 40, max: 100, step: 5 },
					},
				],
			},
			{
				type: "group",
				heading: t("Interaction", "交互", "操作", "조작"),
				items: [
					{
						name: t("Ctrl/Cmd + scroll to zoom", "Ctrl/Cmd + 滚轮缩放", "Ctrl/Cmd + スクロールで拡大・縮小", "Ctrl/Cmd + 스크롤로 확대·축소"),
						desc: t("Plain scrolling keeps scrolling the note.", "普通滚轮仍然照常滚动笔记。", "通常のスクロールではノートがスクロールします。", "일반 스크롤로는 노트를 스크롤합니다."),
						control: { type: "toggle", key: "wheelZoom" },
					},
					{
						name: t("Drag to pan", "拖拽平移", "ドラッグで移動", "끌어서 이동"),
						desc: t(
							"Drag a zoomed-in diagram with the left mouse button or a finger.",
							"放大后可用鼠标左键或手指拖动画布平移。",
							"拡大した図をマウスの左ボタンや指でドラッグして移動します。",
							"확대한 다이어그램을 마우스 왼쪽 버튼이나 손가락으로 끌어 이동합니다.",
						),
						control: { type: "toggle", key: "dragPan" },
					},
					{
						name: t("Toolbar visibility", "工具条显示方式", "ツールバーの表示", "도구 모음 표시"),
						control: {
							type: "dropdown",
							key: "toolbarMode",
							options: {
								hover: t("On hover", "悬停显示", "マウスを重ねたとき", "마우스를 올렸을 때"),
								always: t("Always visible", "常显", "常に表示", "항상 표시"),
							},
						},
					},
					{
						name: t("Double-click action", "双击操作", "ダブルクリックの動作", "두 번 클릭 동작"),
						desc: t(
							"Double-clicking a diagram opens it expanded. You can give the gesture back to resetting the zoom, or turn it off.",
							"双击图表的默认行为是展开查看；也可以改为复位缩放，或什么都不做。",
							"図をダブルクリックすると拡大表示します。倍率をリセットする動作に変更したり、無効にしたりできます。",
							"다이어그램을 두 번 클릭하면 확대 보기로 열립니다. 배율 초기화로 바꾸거나 동작을 끌 수 있습니다.",
						),
						control: {
							type: "dropdown",
							key: "doubleClickAction",
							options: {
								viewer: t("Open expanded (default)", "展开查看（默认）", "拡大表示で開く（既定）", "확대 보기로 열기(기본값)"),
								reset: t("Reset zoom", "复位缩放", "倍率をリセット", "배율 초기화"),
								off: t("Do nothing", "不响应", "何もしない", "동작 없음"),
							},
						},
					},
				],
			},
			{
				type: "group",
				heading: t("Rendering", "渲染", "レンダリング", "렌더링"),
				items: [
					{
						name: t("Enable Clean Mermaid rendering", "启用 Clean Mermaid 渲染", "Clean Mermaid のレンダリングを有効にする", "Clean Mermaid 렌더링 사용"),
						desc: t(
							"When off, diagrams are rendered with mermaid's stock look instead of the clean card.",
							"关闭后图表改用 mermaid 原生外观渲染，不再套用卡片样式。",
							"オフにすると、Mermaid 標準の外観で図を描画します。",
							"끄면 Mermaid의 기본 모양으로 다이어그램을 그립니다.",
						),
						control: { type: "toggle", key: "enableRendering" },
					},
					{
						name: t("Render as image", "图片化渲染", "画像として表示", "이미지로 표시"),
						desc: t(
							"Display the diagram as an <img> (SVG data URL) so Obsidian themes cannot restyle it. Turn off to keep the live SVG.",
							"以 <img>（SVG data URL）方式显示图表，避免被 Obsidian 主题样式影响；关闭则保留内联 SVG。",
							"図を <img>（SVG データ URL）として表示し、Obsidian のテーマによるスタイル変更を防ぎます。オフにするとインライン SVG が使われます。",
							"다이어그램을 <img>(SVG 데이터 URL)로 표시해 Obsidian 테마가 스타일을 바꾸지 못하게 합니다. 끄면 인라인 SVG로 표시합니다.",
						),
						control: { type: "toggle", key: "imageify" },
					},
					{
						name: t("Support %% cm: %% directives", "支持 %% cm: %% 指令", "%% cm: %% ディレクティブを使う", "%% cm: %% 지시문 사용"),
						desc: t(
							"Allow per-diagram overrides like %% cm:theme=neutral %%, %% cm:layout=dagre %% and %% cm:plain %%.",
							"允许按图覆盖设置，例如 %% cm:theme=neutral %%、%% cm:layout=dagre %%、%% cm:plain %%。",
							"%% cm:theme=neutral %%、%% cm:layout=dagre %%、%% cm:plain %% などで、図ごとの設定を変更できます。",
							"%% cm:theme=neutral %%, %% cm:layout=dagre %%, %% cm:plain %% 등으로 다이어그램별 설정을 바꿀 수 있습니다.",
						),
						control: { type: "toggle", key: "enableDirectives" },
					},
					{
						name: t("Decision node shape", "判断节点形状", "分岐ノードの形", "판단 노드 모양"),
						desc: t(
							"mermaid draws a decision as a square diamond whose side is the label's width plus its height, so a one-line label sits in a lot of empty space. “Compact” keeps the diamond but sizes it to the label. Plain blocks (%% cm:plain %%) always use mermaid's own square. Diagrams using the Pele layout keep Pele's own diamond.",
							"mermaid 把判断节点画成正方形菱形，边长等于标签宽度加高度，所以一行文字会被撑进一大片空白。「紧凑」保留菱形、但让尺寸贴着文字量。「原生」即 mermaid 内置画法。plain 块（%% cm:plain %%）恒用原生正方形。使用 Pele 布局的图不受影响，恒为 Pele 自己的菱形。",
							"Mermaid 標準のひし形は、ラベルの幅と高さを足した長さが一辺になるため、一行のラベルの周りに大きな余白ができます。「コンパクト」はラベルに合わせてひし形の大きさを調整します。%% cm:plain %% の図には常に標準の形を使います。Pele レイアウトの図には影響せず、Pele 自身のひし形のままになります。",
							"Mermaid 기본 마름모의 한 변은 라벨의 너비와 높이의 합이라 한 줄짜리 라벨 주위에 여백이 크게 생깁니다. ‘작은 마름모’는 라벨에 맞춰 크기를 조정합니다. %% cm:plain %% 블록에는 항상 기본 모양을 사용합니다. Pele 레이아웃을 사용하는 다이어그램에는 적용되지 않으며 Pele 자체의 마름모로 표시됩니다.",
						),
						control: {
							type: "dropdown",
							key: "decisionShape",
							options: {
								compact: t("Compact diamond (default)", "紧凑菱形（默认）", "コンパクトなひし形（既定）", "작은 마름모(기본값)"),
								native: t("mermaid square", "mermaid 正方形", "Mermaid 標準の正方形", "Mermaid 기본 정사각형"),
							},
						},
					},
				],
			},
			{
				type: "group",
				heading: t("Export", "导出", "エクスポート", "내보내기"),
				items: [
					{
						name: t("PNG resolution", "PNG 分辨率", "PNG の解像度", "PNG 해상도"),
						desc: t(
							"Export scale factor for downloaded and copied PNG images.",
							"下载或复制 PNG 时使用的放大倍率。",
							"PNG をダウンロードまたはコピーするときの倍率です。",
							"PNG를 다운로드하거나 복사할 때 적용할 배율입니다.",
						),
						control: {
							type: "dropdown",
							key: "pngScale",
							options: { "1": "1×", "2": t("2× (default)", "2×（默认）", "2×（既定）", "2×(기본값)"), "3": "3×" },
						},
					},
					{
						name: t("PNG background", "PNG 背景", "PNG の背景", "PNG 배경"),
						desc: t(
							"Use the theme background colour for PNG exports, or keep the background transparent.",
							"导出 PNG 时使用主题背景色，或保持透明背景。",
							"テーマの背景色を使うか、透明な背景で PNG を出力します。",
							"테마의 배경색을 사용하거나 투명한 배경으로 PNG를 내보냅니다.",
						),
						control: {
							type: "dropdown",
							key: "pngBackground",
							options: {
								theme: t("Theme background", "主题背景", "テーマの背景色", "테마 배경색"),
								transparent: t("Transparent", "透明", "透明", "투명"),
							},
						},
					},
				],
			},
			{
				type: "group",
				heading: t("Custom themes", "自定义主题", "カスタムテーマ", "사용자 지정 테마"),
				items: [
					{
						name: "",
						render: (setting: Setting) => {
							// 这一节有自己的 DOM 结构与配套样式，整段按原样画，不交给框架排版。
							setting.setClass("cm-theme-settings");
							setting.settingEl.empty();
							this.renderCustomThemes(setting.settingEl, t);
						},
					},
				],
			},
			{
				name: "",
				render: (setting: Setting) => {
					setting.addButton((button) =>
						button
							.setButtonText(t("Restore default settings", "恢复默认设置", "設定を初期値に戻す", "기본 설정 복원"))
							.onClick(async () => {
								await this.plugin.updateSettings(structuredClone(DEFAULT_SETTINGS));
								this.update();
							}),
					);
				},
			},
		];
	}

	private themeOptions(t: Translate): Record<string, string> {
		const options: Record<string, string> = {};
		for (const theme of allThemes(this.plugin.settings)) {
			options[theme.id] = theme.builtin ? theme.name : `${theme.name}${t(" (custom)", "（自定义）", "（カスタム）", "(사용자 지정)")}`;
		}
		return options;
	}

	/**
	 * 没有宿主 Pele（Obsidian 1.15 之前）时不列出 Pele；但存档里正好选着它时保留显示，
	 * 免得下拉框空白 —— 那种情况下图会按默认布局画，见 `resolveLayout`。
	 */
	private layoutOptions(t: Translate): Record<string, string> {
		const options: Record<string, string> = {
			elk: t("ELK (default)", "ELK（默认）", "ELK（既定）", "ELK(기본값)"),
			dagre: "Dagre",
		};
		if (this.plugin.pele !== "unavailable" || this.plugin.settings.layoutEngine === "pele") {
			options.pele = t("Pele (built into Obsidian)", "Pele（Obsidian 内置）", "Pele（Obsidian 内蔵）", "Pele(Obsidian 내장)");
		}
		return options;
	}

	private renderCustomThemes(containerEl: HTMLElement, t: Translate): void {
		containerEl.createEl("p", {
			cls: "setting-item-description",
			text: t(
				"A custom theme is a plain Mermaid themeVariables object. Start from a built-in theme, then adjust the colours. Invalid JSON is rejected and the last valid version stays in effect. Diagrams using the Pele layout get an approximate match of these colours.",
				"自定义主题就是一份 Mermaid themeVariables JSON。可从内置主题复制后调整配色；非法 JSON 会被拒绝并保留上一版生效值。使用 Pele 布局的图按这些颜色做近似对应。",
				"カスタムテーマは Mermaid の themeVariables を指定する JSON オブジェクトです。組み込みテーマを元に色を調整できます。無効な JSON を入力すると、最後に有効だった設定が使われます。Pele レイアウトの図では、これらの色が近似的に対応付けられます。",
				"사용자 지정 테마는 Mermaid의 themeVariables를 담은 JSON 객체입니다. 기본 제공 테마에서 시작해 색을 바꿀 수 있습니다. 잘못된 JSON을 입력하면 마지막으로 유효했던 설정이 유지됩니다. Pele 레이아웃을 사용하는 다이어그램에서는 이 색상이 근사하게 대응됩니다.",
			),
		});

		const list = containerEl.createDiv({ cls: "cm-theme-list" });
		this.plugin.settings.customThemes.forEach((_theme, index) =>
			this.renderCustomTheme(list, index, t),
		);

		new Setting(containerEl)
			.setName(t("Add custom theme", "新增自定义主题", "カスタムテーマを追加", "사용자 지정 테마 추가"))
			.setDesc(
				t(
					"Creates a new theme seeded from the selected built-in theme.",
					"基于所选内置主题复制出一个新的自定义主题。",
					"選んだ組み込みテーマを元に新しいテーマを作成します。",
					"선택한 기본 제공 테마를 바탕으로 새 테마를 만듭니다.",
				),
			)
			.addDropdown((dropdown) => {
				for (const builtin of BUILTIN_THEMES) {
					dropdown.addOption(builtin.id, builtin.name);
				}
				dropdown.setValue(this.themeTemplate).onChange((value) => {
					this.themeTemplate = value;
				});
			})
			.addButton((button) =>
				button
					.setButtonText(t("Add", "新增", "追加", "추가"))
					.setCta()
					.onClick(async () => {
						const base = findTheme(this.plugin.settings, this.themeTemplate) ?? BUILTIN_THEMES[0];
						this.plugin.settings.customThemes.push({
							id: this.uniqueCustomId(base.id),
							name: `${base.name} ${t("copy", "副本", "のコピー", "사본")}`,
							dark: base.dark,
							variables: structuredClone(base.variables),
						});
						await this.plugin.saveSettings();
						this.update();
						this.plugin.refreshAll();
					}),
			);
	}

	private renderCustomTheme(list: HTMLElement, index: number, t: Translate): void {
		const plugin = this.plugin;
		const theme = plugin.settings.customThemes[index];
		if (!theme) {
			return;
		}

		const block = list.createDiv({ cls: "cm-theme-editor" });

		new Setting(block)
			.setName(theme.id)
			.addText((text) =>
				text
					.setPlaceholder(t("Theme name", "主题名称", "テーマ名", "테마 이름"))
					.setValue(theme.name)
					.onChange(async (value) => {
						theme.name = value.trim() || theme.id;
						await plugin.saveSettings();
						plugin.refreshAll();
					}),
			)
			.addToggle((toggle) =>
				toggle
					.setTooltip(t("Dark theme", "深色主题", "ダークテーマ", "다크 테마"))
					.setValue(theme.dark)
					.onChange(async (value) => {
						theme.dark = value;
						await plugin.saveSettings();
						plugin.refreshAll();
					}),
			)
			.addExtraButton((button) =>
				button
					.setIcon("trash")
					.setTooltip(t("Delete theme", "删除主题", "テーマを削除", "테마 삭제"))
					.onClick(async () => {
						plugin.settings.customThemes.splice(index, 1);
						clearThemeReferences(plugin.settings, theme.id);
						await plugin.saveSettings();
						this.update();
						plugin.refreshAll();
					}),
			);

		const textarea = block.createEl("textarea", { cls: "cm-theme-json" });
		textarea.value = stringifyThemeVariables(theme.variables);
		textarea.spellcheck = false;
		textarea.setAttribute("rows", "10");

		const status = block.createDiv({
			cls: "cm-theme-status",
			text: t("Valid themeVariables JSON", "themeVariables JSON 合法", "themeVariables の JSON は有効です", "themeVariables JSON이 유효합니다"),
		});

		// Pele 只认少数主题键。把它不认的键列出来，免得用户以为在 Pele 图上也会生效。
		const peleNote = block.createEl("p", { cls: "setting-item-description" });
		const syncPeleNote = (): void => {
			const fields = unmappedThemeFields(theme.variables);
			// 用内联样式收起：主题可能给这个类写了 display，会盖掉 `hidden` 属性，空段落就撑出一段留白。
			peleNote.style.display = fields.length ? "" : "none";
			peleNote.textContent = fields.length
				? t("Not applied to Pele diagrams: ", "对 Pele 布局的图不生效：", "Pele の図には適用されません: ", "Pele 다이어그램에는 적용되지 않음: ") +
					fields.join(", ")
				: "";
		};
		syncPeleNote();

		let timer = 0;
		textarea.addEventListener("input", () => {
			window.clearTimeout(timer);
			timer = window.setTimeout(() => {
				const result = parseThemeVariables(textarea.value);
				if (!result.ok) {
					const message =
						result.reason === "not-object"
							? t(
								"The value must be a JSON object — keeping the previous value.",
								"值必须是 JSON 对象 — 保留上一版生效值。",
								"JSON オブジェクトを入力してください。以前の設定が使われます。",
								"JSON 객체를 입력하세요. 이전 설정을 유지합니다.",
							)
							: t(
								"Invalid JSON — keeping the previous value.",
								"JSON 非法 — 保留上一版生效值。",
								"JSON が無効です。以前の設定が使われます。",
								"JSON이 올바르지 않습니다. 이전 설정을 유지합니다.",
							);
					status.setText(result.detail ? `${message} ${result.detail}` : message);
					status.addClass("cm-invalid");
					textarea.addClass("cm-invalid");
					return;
				}
				status.setText(t(
					"Valid themeVariables JSON",
					"themeVariables JSON 合法",
					"themeVariables の JSON は有効です",
					"themeVariables JSON이 유효합니다",
				));
				status.removeClass("cm-invalid");
				textarea.removeClass("cm-invalid");
				theme.variables = result.variables;
				syncPeleNote();
				void plugin.saveSettings().then(() => plugin.refreshAll());
			}, 600);
		});
	}

	private uniqueCustomId(base: string): string {
		const existing = new Set(this.plugin.settings.customThemes.map((theme) => theme.id));
		let candidate = `${base}-custom`;
		let counter = 1;
		while (existing.has(candidate)) {
			counter++;
			candidate = `${base}-custom-${counter}`;
		}
		return candidate;
	}
}
