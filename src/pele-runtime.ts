import type { RenderEngine, RenderRequest, RenderedDiagram } from "./render-engine";
import { peleSeries, peleTheme, peleThemeOverrides, sourceThemeVariables } from "./pele-theme";
import type { PeleRuntime } from "./pele-types";
import { centerSvgHorizontally, normalizeSvg } from "./svg-utils";
import { SYSTEM_FONT_STACK, themeIdentity, type ThemeDefinition } from "./themes";

/**
 * 宿主内置 Pele 的 `RenderEngine` 实现，只处理 `layout === "pele"` 的请求（分走在 `./renderer`）。
 *
 * 不 import 任何 Pele 包：运行时由 `main.ts` 在 `await loadMermaid()` 之后把全局 `pele` 交进来。
 * 渲染本身是同步的，`render()` 返回 Promise 只为遵守契约 —— 冷渲染也在同一轮微任务里完成，
 * 卡片不会晚一帧才长高。取舍见 docs/adr/0006-pele-as-optional-layout.md。
 */

/** 宿主没有可用的 Pele：Obsidian 1.15 之前，或全局 `pele` 没暴露出来。 */
export class PeleUnavailableError extends Error {
	constructor() {
		super("The Pele layout needs Obsidian 1.15 or later.");
		this.name = "PeleUnavailableError";
	}
}

/** 源码里有 `$$` 公式。Pele 下没有可用的公式渲染器，硬画只会显示一行 TeX 源码。 */
export class PeleMathUnsupportedError extends Error {
	constructor() {
		super("Pele cannot render math formulas.");
		this.name = "PeleMathUnsupportedError";
	}
}

let runtime: PeleRuntime | undefined;
let sanitizeSvg: ((svg: string) => string) | undefined;
/** 外观或字体每变一次就加一：旧缓存是按旧外观烘出来的，不能再命中。 */
let revision = 0;
let renderSeq = 0;
const cache = new Map<string, RenderedDiagram>();
const CACHE_LIMIT = 100;

export function initializePele(pele: PeleRuntime, sanitize: (svg: string) => string): void {
	runtime = pele;
	sanitizeSvg = sanitize;
	invalidatePele();
}

/** 外观或字体变了：清缓存，并让 Pele 忘掉按旧字体量的文字宽度。返回清空前有没有缓存。 */
export function invalidatePele(): boolean {
	const hadCache = cache.size > 0;
	revision++;
	cache.clear();
	runtime?.forgetTextWidths();
	return hadCache;
}

function isDarkDocument(): boolean {
	return document.body.classList.contains("theme-dark");
}

function cacheKey(request: RenderRequest): string {
	// plain 模式把宿主外观烘进 SVG，所以明暗要进 key —— 否则切换明暗时会重放出另一套样子。
	return [
		revision,
		request.plain ? `plain:${isDarkDocument() ? "dark" : "light"}` : themeIdentity(request.theme),
		request.code,
	].join("\u0000");
}

function peek(request: RenderRequest): RenderedDiagram | null {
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

interface Appearance {
	/** 要写回 SVG 根节点的 `--pele-*` 变量，全部是解析后的具体值。 */
	colors: Record<string, string>;
	font: string;
	mono: string;
	size: number;
}

/**
 * 把主题映射出的变量解析成具体值。
 *
 * 卡片是 `<img src="data:…">`，导出也是，页面样式继承不进去，所以颜色、字重、字体都得在这里定死。
 * 借一个带 `.mermaid` 类的隐藏元素读计算样式：宿主把 `--pele-*` 定义在 `body, .mermaid` 上，
 * plain 块要的「Obsidian 自己的外观」就是从它继承来的。
 */
function resolveAppearance(request: RenderRequest, overrides: Record<string, unknown>): Appearance {
	const dark = isDarkDocument();
	const theme: ThemeDefinition = request.theme ?? {
		id: "plain",
		name: "Plain",
		builtin: true,
		dark,
		variables: {},
	};
	// plain 块继承宿主外观、不套主题；源码里写死的颜色仍然生效。
	const variables = request.plain ? {} : theme.variables;
	const sequence = /^\s*sequenceDiagram/m.test(request.code);
	const sourceColors = {
		...peleThemeOverrides(overrides, sequence),
		...peleSeries(overrides, request.code),
	};
	const colors: Record<string, string> = {
		...peleTheme({ ...theme, variables }, sequence, overrides),
		...peleSeries({ ...variables, ...overrides }, request.code),
	};
	const fontSize = Number.parseFloat(String({ ...variables, ...overrides }.fontSize ?? "14"));

	const probe = document.createElement("span");
	probe.className = "mermaid";
	probe.style.display = "none";
	document.body.appendChild(probe);
	try {
		const computed = getComputedStyle(probe);
		for (const field of Object.keys(colors)) {
			if (field === "--pele-font" || field === "--pele-font-mono") {
				continue;
			}
			const inherited =
				request.plain && !sourceColors[field] ? computed.getPropertyValue(field).trim() : "";
			if (field.endsWith("-weight")) {
				probe.style.fontWeight = inherited || colors[field];
				colors[field] = getComputedStyle(probe).fontWeight;
			} else if (field === "--pele-radius") {
				probe.style.borderRadius = inherited || colors[field];
				colors[field] = getComputedStyle(probe).borderTopLeftRadius;
			} else {
				// 先清再设：值不合法时浏览器会忽略赋值，清掉才不会沿用上一个字段的颜色。
				probe.style.color = "";
				probe.style.color = inherited || colors[field];
				colors[field] = getComputedStyle(probe).color;
			}
		}
		probe.style.fontFamily =
			sourceColors["--pele-font"] ||
			(request.plain
				? computed.getPropertyValue("--font-mermaid").trim() || SYSTEM_FONT_STACK
				: colors["--pele-font"]);
		const font = getComputedStyle(probe).fontFamily;
		probe.style.fontFamily =
			(request.plain ? computed.getPropertyValue("--font-monospace").trim() : "") ||
			colors["--pele-font-mono"];
		return {
			colors: { ...colors, "--pele-font": font },
			font,
			mono: getComputedStyle(probe).fontFamily,
			size: Number.isFinite(fontSize) && fontSize > 0 ? fontSize : 14,
		};
	} finally {
		probe.remove();
	}
}

async function render(request: RenderRequest): Promise<RenderedDiagram> {
	if (!runtime || !sanitizeSvg) {
		throw new PeleUnavailableError();
	}
	if (/\$\$/.test(request.code)) {
		throw new PeleMathUnsupportedError();
	}
	const cached = peek(request);
	if (cached) {
		return cached;
	}

	const overrides = sourceThemeVariables(request.code);
	const appearance = resolveAppearance(request, overrides);
	const result = runtime.render(request.code, {
		idPrefix: `cm-pele-${++renderSeq}`,
		responsive: false,
		autoDirection: false,
		fontFamily: appearance.font,
		fontFamilyMono: appearance.mono,
		fontSize: appearance.size,
	});

	// 顺序不能换：先净化，再把颜色写回去。写回的值全部来自主题映射与计算样式，是可信的。
	const normalized = normalizeSvg(sanitizeSvg(result.svg));
	const root = new DOMParser().parseFromString(normalized.svg, "image/svg+xml")
		.documentElement as unknown as SVGSVGElement;
	for (const [name, value] of Object.entries(appearance.colors)) {
		root.style.setProperty(name, value);
	}
	centerSvgHorizontally(root);
	const rendered: RenderedDiagram = {
		svg: new XMLSerializer().serializeToString(root),
		width: normalized.width,
		height: normalized.height,
	};

	const key = cacheKey(request);
	cache.set(key, rendered);
	while (cache.size > CACHE_LIMIT) {
		const oldest = cache.keys().next().value;
		if (oldest === undefined) {
			break;
		}
		cache.delete(oldest);
	}
	return rendered;
}

/** `./render-engine` 契约的 Pele 实现。上层通过 `./renderer` 拿到它。 */
export const peleEngine: RenderEngine = { peek, render };
