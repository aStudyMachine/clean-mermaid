import {
	invalidatePele,
	PeleMathUnsupportedError,
	PeleUnavailableError,
	peekRendered,
	renderDiagram,
	type RenderRequest,
} from "../../src/renderer";
import { svgToDataUrl } from "../../src/svg-utils";
import { BUILTIN_THEMES } from "../../src/themes";
import { initializeHostFixture } from "./host-fixture";

/**
 * Pele 路径的浏览器验证页（pele.html）。
 *
 * 与 render.html 的分工：那页守 mermaid 路径没被改动，这页守 `layout: "pele"` 的行为 ——
 * 分流不漏给 mermaid、主题映射后的颜色确实烘进 SVG、图片与导出路径可用、公式与语法错误的报错、
 * plain 块继承宿主外观、缓存失效，以及长自环的居中。任何一条不过，页面以 failed 收尾。
 */

const FLOW = `flowchart TD
  A[开始] --> B{判断条件}
  B -->|是| C[处理数据]
  B -->|否| D[结束流程]
  C --> D`;

/** pele.html 模仿宿主写在 `body, .mermaid` 上的 Pele 变量；plain 块要继承的就是它们。 */
const HOST = { bg: "#fffdf5", surface: "#eef4ff", darkBg: "#1b1d23" };

function request(code: string, patch: Partial<RenderRequest> = {}): RenderRequest {
	return {
		code,
		theme: BUILTIN_THEMES[0],
		layout: "pele",
		elkMergeEdges: "default",
		elkNodePlacement: "default",
		decisionShape: "compact",
		plain: false,
		...patch,
	};
}

const results: Record<string, unknown>[] = [];
(window as unknown as Record<string, unknown>).__cmPeleResults = results;

/** 记录一条检查；`pass` 为 false 时直接抛错，让页面以 failed 收尾。 */
function check(name: string, pass: boolean, detail: Record<string, unknown> = {}): void {
	results.push({ check: name, pass, ...detail });
	if (!pass) {
		throw new Error(`检查未通过：${name}`);
	}
}

function parse(svg: string): SVGSVGElement {
	return new DOMParser().parseFromString(svg, "image/svg+xml").documentElement as unknown as SVGSVGElement;
}

/** SVG 根节点上烘好的 `--pele-*` 变量值。 */
function variable(svg: string, name: string): string {
	return parse(svg).style.getPropertyValue(name).trim();
}

/** `#rgb` / `#rrggbb` → `rgb(r, g, b)`，即浏览器计算样式统一的写法。 */
function toRgb(hex: string): string {
	const value = hex.replace("#", "");
	const full = value.length === 3 ? [...value].map((char) => char + char).join("") : value;
	const [r, g, b] = [0, 2, 4].map((at) => Number.parseInt(full.slice(at, at + 2), 16));
	return `rgb(${r}, ${g}, ${b})`;
}

function polygonBox(svg: string, selector: string): { width: number; height: number } | null {
	const points = parse(svg).querySelector(selector)?.getAttribute("points")?.trim();
	if (!points) {
		return null;
	}
	const pairs = points.split(/\s+/).map((pair) => pair.split(",").map(Number));
	const xs = pairs.map(([x]) => x);
	const ys = pairs.map(([, y]) => y);
	return { width: Math.max(...xs) - Math.min(...xs), height: Math.max(...ys) - Math.min(...ys) };
}

/** 等一个本该失败的渲染，把它抛出的错误交回来；成功了反而算失败。 */
async function failure(promise: Promise<unknown>): Promise<Error> {
	try {
		await promise;
	} catch (error) {
		return error instanceof Error ? error : new Error(String(error));
	}
	throw new Error("本该失败的渲染却成功了");
}

function show(svg: string, background: string): void {
	const box = document.createElement("div");
	box.style.background = background;
	box.style.padding = "16px";
	box.style.margin = "16px 0";
	box.style.border = "1px solid #ccc";
	box.style.display = "flex";
	box.style.justifyContent = "center";
	const img = document.createElement("img");
	img.src = svgToDataUrl(svg);
	img.style.width = "420px";
	box.appendChild(img);
	document.getElementById("out")!.appendChild(box);
}

async function main(): Promise<void> {
	// 0. 宿主没有 Pele（探测结果为 false、引擎未初始化）：`pele` 请求必须明确失败，
	//    而且不能漏给 mermaid —— 否则用户选了 Pele 却静默拿到 Dagre（见 ADR 0006）。
	//    （明细里不用 `error` 作字段名：验证页约定带 `error` 的记录就是失败。）
	const unavailable = await failure(renderDiagram(request(FLOW)));
	const leakedToMermaid =
		peekRendered(request(FLOW, { layout: "dagre" })) ?? peekRendered(request(FLOW, { layout: "elk" }));
	check("pele never falls through to mermaid", unavailable instanceof PeleUnavailableError && !leakedToMermaid, {
		errorName: unavailable.name,
		mermaidCacheFilled: !!leakedToMermaid,
	});

	initializeHostFixture();

	// 1. 四套主题：映射后的颜色必须烘进 SVG 根节点 —— 卡片是 <img>，继承不到页面样式。
	for (const theme of BUILTIN_THEMES) {
		const rendered = await renderDiagram(request(FLOW, { theme }));
		const surface = variable(rendered.svg, "--pele-surface");
		const background = variable(rendered.svg, "--pele-bg");
		check(
			`theme ${theme.id}`,
			surface === toRgb(String(theme.variables.primaryColor)) && background === toRgb(String(theme.variables.background)),
			{ surface, background, width: Math.round(rendered.width), height: Math.round(rendered.height) },
		);
		show(rendered.svg, String(theme.variables.background));
	}

	// 2. 分流：`pele` 产出 Pele 的 SVG；同一份源码的 `elk` 请求仍是 mermaid 的输出。
	const pele = await renderDiagram(request(FLOW));
	const elk = await renderDiagram(request(FLOW, { layout: "elk" }));
	const root = parse(pele.svg);
	check("routing", root.classList.contains("pele") && !parse(elk.svg).classList.contains("pele"), {
		peleBytes: pele.svg.length,
		elkBytes: elk.svg.length,
	});

	// 3. 判断节点：Pele 恒用它自己的 1.6:1 菱形，「判断节点形状」设置不参与。
	const diamond = polygonBox(pele.svg, "g.pele-node.pele-shape-diam > polygon");
	check(
		"pele decision diamond",
		!!diamond && Math.abs(diamond.width / diamond.height - 1.6) < 0.02,
		{ size: diamond ? `${diamond.width.toFixed(1)}x${diamond.height.toFixed(1)}` : null },
	);

	// 4. 图片化：SVG 作为 data URL 能独立解码，尺寸等于 viewBox。
	const image = new Image();
	image.src = svgToDataUrl(pele.svg);
	await image.decode();
	check("image decode", image.naturalWidth === pele.width && image.naturalHeight === pele.height, {
		decoded: `${image.naturalWidth}x${image.naturalHeight}`,
		expected: `${pele.width}x${pele.height}`,
	});

	// 5. 导出路径：data URL 画进 canvas 后取得到节点填充色，说明颜色真的烘进去了。
	const canvas = document.createElement("canvas");
	canvas.width = image.naturalWidth;
	canvas.height = image.naturalHeight;
	const context = canvas.getContext("2d")!;
	context.drawImage(image, 0, 0);
	const pixels = context.getImageData(0, 0, canvas.width, canvas.height).data;
	const [red, green, blue] = toRgb(String(BUILTIN_THEMES[0].variables.primaryColor))
		.match(/\d+/g)!
		.map(Number);
	let surfacePixels = 0;
	for (let at = 0; at < pixels.length; at += 4) {
		if (pixels[at] === red && pixels[at + 1] === green && pixels[at + 2] === blue) {
			surfacePixels++;
		}
	}
	check("export rasterises with theme colour", surfacePixels > 0, { surfacePixels });

	// 6. 缓存：同一请求命中同一份结果；失效只清 Pele 的缓存，不碰 mermaid 的。
	const cached = await renderDiagram(request(FLOW));
	check("cache hit", cached === pele, {});
	invalidatePele();
	const refreshed = await renderDiagram(request(FLOW));
	check(
		"cache invalidated",
		refreshed !== pele && peekRendered(request(FLOW, { layout: "elk" })) === elk,
		{ mermaidCacheKept: peekRendered(request(FLOW, { layout: "elk" })) === elk },
	);

	// 7. 源码里的 themeVariables 在 Pele 下同样生效（经映射），且压得过主题。
	const overridden = await renderDiagram(
		request(`%%{init: {"themeVariables": {"primaryColor": "#ff0000"}}}%%\n${FLOW}`),
	);
	check("source themeVariables override", variable(overridden.svg, "--pele-surface") === "rgb(255, 0, 0)", {
		surface: variable(overridden.svg, "--pele-surface"),
	});

	// 8. `$$` 公式：Pele 下没有公式渲染器，必须明确报错，而不是画出 TeX 源码。
	const math = await failure(renderDiagram(request('flowchart TD\n  A["面积 $$\\pi r^2$$"] --> B[结果]')));
	check("math rejected", math instanceof PeleMathUnsupportedError, { errorName: math.name });

	// 9. 语法错误：原样带出 Pele 的错误码与行号，错误卡片靠它们定位。
	const syntax = await failure(renderDiagram(request("flowchart LR\n  A --> --> B")));
	const syntaxError = syntax as Error & { code?: string; line?: number };
	check("syntax error surfaced", syntaxError.code === "syntax" && syntaxError.line === 2, {
		code: syntaxError.code,
		line: syntaxError.line,
	});

	// 10. plain 块：继承宿主的外观（pele.html 写在 `.mermaid` 上的变量），不套插件主题。
	document.body.classList.remove("theme-dark");
	const plain = await renderDiagram(request(FLOW, { theme: null, plain: true }));
	check(
		"plain inherits the host look",
		variable(plain.svg, "--pele-bg") === toRgb(HOST.bg) &&
			variable(plain.svg, "--pele-surface") === toRgb(HOST.surface),
		{
			background: variable(plain.svg, "--pele-bg"),
			surface: variable(plain.svg, "--pele-surface"),
			font: variable(plain.svg, "--pele-font"),
		},
	);
	document.body.classList.add("theme-dark");
	const plainDark = await renderDiagram(request(FLOW, { theme: null, plain: true }));
	document.body.classList.remove("theme-dark");
	check(
		"plain keys the appearance",
		plainDark.svg !== plain.svg && variable(plainDark.svg, "--pele-bg") === toRgb(HOST.darkBg),
		{ darkBackground: variable(plainDark.svg, "--pele-bg") },
	);

	// 11. 净化：标签里的可执行内容进不了输出，内联进页面也不会执行。
	const payload = await renderDiagram(
		request('flowchart TD\n  A["<img src=x onerror=window.__cmPeleXss=1>"] --> B[ok]'),
	);
	const holder = document.createElement("div");
	holder.innerHTML = payload.svg;
	document.body.appendChild(holder);
	await new Promise((resolve) => setTimeout(resolve, 200));
	check(
		"svg sanitization",
		!/onerror/i.test(payload.svg) &&
			holder.querySelector("[onerror]") === null &&
			(window as unknown as Record<string, unknown>).__cmPeleXss !== 1,
		{},
	);
	holder.remove();

	// 12. 状态图长自环：图形要落在 viewBox 的水平正中，而不是被挤到一侧。
	const state = await renderDiagram(
		request("stateDiagram-v2\n  [*] --> s1\n  s1 --> s1: 一个很长很长的自环标签文字\n  s1 --> done: 成功\n"),
	);
	const host = document.createElement("div");
	host.style.cssText = "position:absolute;visibility:hidden;width:0;height:0;overflow:hidden";
	const stateRoot = parse(state.svg);
	host.appendChild(stateRoot);
	document.body.appendChild(host);
	const box = stateRoot.getBBox();
	const view = stateRoot.viewBox.baseVal;
	host.remove();
	const offset = Math.abs(box.x + box.width / 2 - view.x - view.width / 2);
	check("state self-loop stays centred", box.width > 0 && offset <= 1.5, {
		offset: Number(offset.toFixed(2)),
		size: `${Math.round(view.width)}x${Math.round(view.height)}`,
	});
	show(state.svg, String(BUILTIN_THEMES[0].variables.background));

	// 13. 无障碍引用的标题 id 带唯一前缀。Pele 1.13.0 的其余元素 id 是节点名、不带前缀，
	//     但输出里没有任何引用指向它们（关闭图片化、同页多图时也只是重名，不影响显示）。
	const sequence = 'sequenceDiagram\n  accTitle: 标题\n  A->>B: 你好';
	const ids = (svg: string) => Array.from(parse(svg).querySelectorAll("[id]"), (element) => element.id);
	const firstIds = ids((await renderDiagram(request(sequence))).svg);
	invalidatePele();
	const secondIds = ids((await renderDiagram(request(sequence))).svg);
	check(
		"aria title id is unique per render",
		firstIds.length > 0 && firstIds.every((id) => !secondIds.includes(id)),
		{ firstIds, secondIds },
	);
}

main()
	.then(() => {
		(window as unknown as Record<string, unknown>).__cmPeleDone = true;
	})
	.catch((error) => {
		(window as unknown as Record<string, unknown>).__cmPeleDone = "failed";
		document.getElementById("out")!.textContent = String(error);
	});
