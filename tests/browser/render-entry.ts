import { BUILTIN_THEMES } from "../../src/themes";
import { renderDiagram } from "../../src/renderer";

const FLOW = `flowchart TD
  A[开始] --> B{判断条件}
  B -->|是| C[处理数据]
  B -->|否| D[结束流程]
  C --> D`;

const STATE = `stateDiagram-v2
  [*] --> S1
  state "待成团：团长未付" as S1
  S1 --> S2 : 团长本人支付成功回调
  state "拼团中：团长已付并开始计时" as S2
  S2 --> Success : 已付人数达标
  S2 --> Fail : 到期且未开启模拟成团
  state "拼团成功" as Success
  state "拼团失败" as Fail
  Success --> [*]
  Fail --> [*]`;

const results: unknown[] = [];
(window as unknown as Record<string, unknown>).__cmResults = results;

/**
 * 量出判断节点菱形的包围盒。
 *
 * mermaid 13 把节点画在 `g.node` 里，菱形是里面唯一的 `<polygon>`（矩形节点是 `<rect>`，
 * 箭头是 `<path>`），所以按 `g.node polygon` 定位即可。
 *
 * 这是「紧凑菱形补丁真的打在 mermaid 渲染时读的那份形状表上」的唯一硬证据：
 * 补丁静默失效时图照样出得来，只是菱形仍是正方形，肉眼在缩略图里很容易看漏。
 */
function decisionPolygonBox(svg: string): { width: number; height: number } | null {
	const polygon = new DOMParser()
		.parseFromString(svg, "image/svg+xml")
		.querySelector("g.node polygon");
	const raw = polygon?.getAttribute("points")?.trim();
	if (!raw) {
		return null;
	}
	const points = raw.split(/\s+/).map((pair) => pair.split(",").map(Number));
	if (points.length !== 4 || points.some(([x, y]) => !Number.isFinite(x) || !Number.isFinite(y))) {
		return null;
	}
	const xs = points.map(([x]) => x);
	const ys = points.map(([, y]) => y);
	return {
		width: Math.max(...xs) - Math.min(...xs),
		height: Math.max(...ys) - Math.min(...ys),
	};
}

async function main(): Promise<void> {
	const out = document.getElementById("out")!;

	for (const theme of BUILTIN_THEMES) {
		for (const layout of ["elk", "dagre"] as const) {
			try {
				const rendered = await renderDiagram({
					code: FLOW,
					theme,
					layout,
					elkMergeEdges: "default",
					elkNodePlacement: "default",
					decisionShape: "compact",
					plain: false,
				});
				results.push({
					theme: theme.id,
					layout,
					width: Math.round(rendered.width),
					height: Math.round(rendered.height),
					hasThemeColor: rendered.svg.includes(String(theme.variables.primaryColor)),
					hasFontStack: rendered.svg.includes("PingFang SC"),
					svgBytes: rendered.svg.length,
				});

				if (layout === "elk") {
					const box = document.createElement("div");
					box.style.background = String(theme.variables.background);
					box.style.padding = "16px";
					box.style.margin = "16px 0";
					box.style.border = "1px solid #ccc";
					box.style.display = "flex";
					box.style.justifyContent = "center";
					const img = document.createElement("img");
					img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(rendered.svg)}`;
					img.style.width = "520px";
					box.appendChild(img);
					out.appendChild(box);
				}
			} catch (error) {
				results.push({ theme: theme.id, layout, error: error instanceof Error ? error.message : String(error) });
			}
		}
	}

	// 校验手写的 init 指令仍优先于插件配置，布局菜单能拿到覆盖后的布局。
	try {
		const overridden = await renderDiagram({
			code: `%%{init: {"layout": "dagre", "themeVariables": {"mainBkg": "#ff0000"}}}%%\n${FLOW}`,
			theme: BUILTIN_THEMES[0],
			layout: "elk",
			elkMergeEdges: "default",
			elkNodePlacement: "default",
			decisionShape: "compact",
			plain: false,
		});
		results.push({
			check: "user directive wins",
			userOverrideApplied: overridden.svg.includes("#ff0000"),
			pluginLineColorKept: overridden.svg.includes("#a1a1aa"),
			pluginMainBkgReplaced: !overridden.svg.includes("#f1effc"),
			pass: overridden.mermaidLayout?.kind === "graph"
				&& overridden.mermaidLayout.name === "dagre"
				&& overridden.mermaidLayout.found,
		});
	} catch (error) {
		results.push({ check: "user directive wins", error: error instanceof Error ? error.message : String(error) });
	}

	// 校验 plain 模式可渲染，且判断节点在 plain 下仍是 mermaid 内置的正方形菱形
	// （plain 的定义就是「Obsidian 默认会显示的样子」，几何也算样子的一部分）。
	try {
		const plain = await renderDiagram({
			code: FLOW,
			theme: null,
			layout: "dagre",
			elkMergeEdges: "default",
			elkNodePlacement: "default",
			decisionShape: "compact",
			plain: true,
		});
		const box = decisionPolygonBox(plain.svg);
		results.push({
			check: "plain mode",
			width: Math.round(plain.width),
			height: Math.round(plain.height),
			plainKeepsSquareDiamond: !!box && Math.abs(box.width - box.height) < 1,
		});
	} catch (error) {
		results.push({ check: "plain mode", error: error instanceof Error ? error.message : String(error) });
	}

	// 判断节点几何：设置项「紧凑」下是扁菱形，「原生」下退回 mermaid 内置的正方形。
	try {
		const compact = await renderDiagram({
			code: FLOW,
			theme: BUILTIN_THEMES[0],
			layout: "elk",
			elkMergeEdges: "default",
			elkNodePlacement: "default",
			decisionShape: "compact",
			plain: false,
		});
		const box = decisionPolygonBox(compact.svg);
		results.push({
			check: "compact decision shape",
			aspect: box ? Number((box.width / box.height).toFixed(3)) : null,
			size: box ? `${Math.round(box.width)}x${Math.round(box.height)}` : null,
			isFlatDiamond: !!box && box.width > box.height,
			// 等比贴字 + 宽高比夹在 2–4：验证页里的量法与纯模块同一套判据。
			withinAspectBand: !!box && box.width / box.height >= 1.99 && box.width / box.height <= 4.01,
		});

		// 长标签：wrappingWidth 折行后文字框变宽，这里量的是宽高比上限有没有夹住。
		const long = await renderDiagram({
			code: "flowchart TD\n  A{这个判断条件写得很长以至于它必然会在 wrappingWidth 处折行变成两行}",
			theme: BUILTIN_THEMES[0],
			layout: "elk",
			elkMergeEdges: "default",
			elkNodePlacement: "default",
			decisionShape: "compact",
			plain: false,
		});
		const longBox = decisionPolygonBox(long.svg);
		results.push({
			check: "long decision label",
			size: longBox ? `${Math.round(longBox.width)}x${Math.round(longBox.height)}` : null,
			aspect: longBox ? Number((longBox.width / longBox.height).toFixed(3)) : null,
			withinAspectBand: !!longBox && longBox.width / longBox.height <= 4.01,
		});

		// 同一份源码、同一个主题，只有设置项不同 —— 证明几何确实由设置项驱动，而不是缓存串台。
		const native = await renderDiagram({
			code: FLOW,
			theme: BUILTIN_THEMES[0],
			layout: "elk",
			elkMergeEdges: "default",
			elkNodePlacement: "default",
			decisionShape: "native",
			plain: false,
		});
		const nativeBox = decisionPolygonBox(native.svg);
		results.push({
			check: "native decision shape setting",
			aspect: nativeBox ? Number((nativeBox.width / nativeBox.height).toFixed(3)) : null,
			isSquareDiamond: !!nativeBox && Math.abs(nativeBox.width - nativeBox.height) < 1,
		});
	} catch (error) {
		results.push({ check: "compact decision shape", error: error instanceof Error ? error.message : String(error) });
	}

	// 状态图的迁移标签保留圆角描边，但填充色要和状态节点明确区分，避免两者看成同一种节点。
	try {
		for (const theme of BUILTIN_THEMES) {
			const state = await renderDiagram({
				code: STATE,
				theme,
				layout: "elk",
				elkMergeEdges: "default",
				elkNodePlacement: "default",
				decisionShape: "compact",
				plain: false,
			});
			const doc = new DOMParser().parseFromString(state.svg, "image/svg+xml");
			const root = doc.documentElement;
			const nodeRect = root.querySelector("g.node.statediagram-state rect");
			const edgeRect = root.querySelector("g.edgeLabel rect");
			const style = root.getAttribute("style") ?? "";
			const labelFill = String(theme.variables.stateEdgeLabelBackground);
			const usesThemeFill = style.includes(`--mermaid-stateEdgeLabelBackground,${labelFill}`);
			const row = {
				check: "state transition labels",
				theme: theme.id,
				nodeStroked: !!nodeRect && nodeRect.getAttribute("stroke") !== "none",
				labelKeepsBorder:
					!!edgeRect && edgeRect.getAttribute("stroke") !== "none" && edgeRect.getAttribute("stroke") !== "",
				labelFillDistinct: labelFill !== theme.variables.mainBkg && labelFill !== theme.variables.primaryColor,
				labelUsesThemeFill: usesThemeFill,
			};
			results.push(row);
			if (
				!row.nodeStroked ||
				!row.labelKeepsBorder ||
				!row.labelFillDistinct ||
				!row.labelUsesThemeFill
			) {
				throw new Error(`状态图迁移标签样式不符合预期（${theme.id}）`);
			}
		}
	} catch (error) {
		results.push({ check: "state transition labels", error: error instanceof Error ? error.message : String(error) });
	}

	// 不引 @mermaid-js/plugin-math 时，图中 `$$…$$` 标签按字面文本显示（MATH_NOT_RENDERED 警告不阻断）。
	// 判定：不出现数学元素或 katex 类，渲染成功且保留源文本。
	try {
		const math = await renderDiagram({
			code: 'flowchart TD\n  A["能量公式 $$E = m c^2$$"] --> B[结果]',
			theme: BUILTIN_THEMES[0],
			layout: "elk",
			elkMergeEdges: "default",
			elkNodePlacement: "default",
			decisionShape: "compact",
			plain: false,
		});
		results.push({
			check: "math labels fall back to text",
			hasMathElement: math.svg.includes("<math"),
			hasKatexClass: math.svg.includes("katex"),
			keepsSourceText: math.svg.includes("$$E ="),
			rendered: math.width > 0 && math.height > 0,
		});

		const mathBox = document.createElement("div");
		mathBox.style.background = "transparent";
		mathBox.style.padding = "16px";
		mathBox.style.margin = "16px 0";
		mathBox.style.border = "1px dashed #f59e0b";
		mathBox.style.display = "flex";
		mathBox.style.justifyContent = "center";
		const mathImg = document.createElement("img");
		mathImg.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(math.svg)}`;
		mathImg.style.width = "520px";
		mathBox.appendChild(mathImg);
		out.appendChild(mathBox);
	} catch (error) {
		results.push({ check: "math labels fall back to text", error: error instanceof Error ? error.message : String(error) });
	}

	// strict 模式保留 HTTPS 节点链接，`<br/>` 由 SVG tspan 分成两行，并过滤自定义协议。
	for (const layout of ["elk", "dagre"] as const) {
		const link = "https://example.com/";
		const customLink = "obsidian://open?file=Example";
		const diagram = await renderDiagram({
			code: `flowchart TD\n  A["第一行<br/>第二行"] --> B[结果]\n  click A "${link}"\n  click B "${customLink}"`,
			theme: BUILTIN_THEMES[0],
			layout,
			elkMergeEdges: "default",
			elkNodePlacement: "default",
			decisionShape: "compact",
			plain: false,
		});
		const svg = new DOMParser().parseFromString(diagram.svg, "image/svg+xml");
		const links = Array.from(svg.querySelectorAll("a"),
			(anchor) => anchor.getAttribute("href") ?? anchor.getAttribute("xlink:href"),
		);
		const hasLink = links.includes(link);
		const hasCustomLink = links.some((href) => href?.startsWith("obsidian:"));
		const hasLineBreak = Array.from(svg.querySelectorAll("g.node text")).some(
			(text) =>
				(text.textContent ?? "").includes("第一行") && (text.textContent ?? "").includes("第二行"),
		);
		const hasForeignObject = svg.querySelector("foreignObject") !== null;
		results.push({
			check: "strict diagram links and line breaks",
			layout,
			hasLink,
			hasCustomLink,
			hasLineBreak,
			hasForeignObject,
		});
		if (!hasLink || hasCustomLink || !hasLineBreak || hasForeignObject) {
			throw new Error(`strict 模式的节点链接或标签换行不符合预期（${layout}）`);
		}
	}

	// strict 下标签与最终 SVG 都经过净化；v13 把危险标签按字面文本输出，不生成可执行元素。
	try {
		const payload = await renderDiagram({
			code: 'flowchart TD\n  A["<img src=x onerror=window.__cmXss=1>"] --> B[ok]',
			theme: BUILTIN_THEMES[0],
			layout: "elk",
			elkMergeEdges: "default",
			elkNodePlacement: "default",
			decisionShape: "compact",
			plain: false,
		});
		const holder = document.createElement("div");
		holder.innerHTML = payload.svg;
		document.body.appendChild(holder);
		await new Promise((resolve) => setTimeout(resolve, 200));
		const injectedElementFound = holder.querySelector("img") !== null;
		const executableAttributeKept = holder.querySelector("[onerror]") !== null;
		const xssExecuted = (window as unknown as Record<string, unknown>).__cmXss === 1;
		results.push({
			check: "svg sanitization",
			literalTextInOutput: /onerror/i.test(payload.svg),
			injectedElementFound,
			executableAttributeKept,
			xssExecuted,
		});
		holder.remove();
		if (injectedElementFound || executableAttributeKept || xssExecuted) {
			throw new Error("SVG 净化失败");
		}
	} catch (error) {
		results.push({ check: "svg sanitization", error: error instanceof Error ? error.message : String(error) });
		throw error;
	}
}

main()
	.then(() => {
		(window as unknown as Record<string, unknown>).__cmDone = true;
	})
	.catch((error) => {
		(window as unknown as Record<string, unknown>).__cmDone = "failed";
		document.getElementById("out")!.textContent = String(error);
	});
