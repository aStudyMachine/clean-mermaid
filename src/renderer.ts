/**
 * 组合根：决定「当前这个请求用哪个渲染引擎」。
 *
 * 上层（卡片 / 导出 / 查看器 / 浏览器验证页）一律从这里拿能力，不直接 import 任何引擎实现，
 * 也不 import `mermaid`。两个引擎都在这里接线：
 *
 * - `elk` / `dagre`：插件自带的 mermaid（`./mermaid-runtime`）。
 * - `pele`：Obsidian 1.15+ 内置的 Pele（`./pele-runtime`），运行时由 `main.ts` 交进来。
 *
 * Pele 作为布局值而不是独立维度的取舍见 docs/adr/0006-pele-as-optional-layout.md。
 */

import { mermaidEngine } from "./mermaid-runtime";
import { PeleUnavailableError, peleEngine } from "./pele-runtime";
import type { RenderEngine, RenderRequest, RenderedDiagram } from "./render-engine";

export type { RenderEngine, RenderRequest, RenderedDiagram };
export { PeleMathUnsupportedError, PeleUnavailableError } from "./pele-runtime";
export { initializePele, invalidatePele } from "./pele-runtime";

const engine: RenderEngine = mermaidEngine;

/** 宿主 Pele 的探测结果，没登记过就当不可用；落定之前，`pele` 请求都在等它。 */
let peleProbe: Promise<boolean> = Promise.resolve(false);

/** 由 `main.ts` 在启动时登记；验证页用它把提取出来的宿主 Pele 标成可用。 */
export function registerPeleProbe(probe: Promise<boolean>): void {
	peleProbe = probe;
}

/** 同步查缓存；没有则返回 `null`，调用方应改用 `render`。 */
export function peekRendered(request: RenderRequest): RenderedDiagram | null {
	return request.layout === "pele" ? peleEngine.peek(request) : engine.peek(request);
}

export async function renderDiagram(request: RenderRequest): Promise<RenderedDiagram> {
	if (request.layout !== "pele") {
		return engine.render(request);
	}
	// `pele` 必须在这里分走，不能漏给 mermaid：mermaid 12 对未注册的布局名只告警然后回落 dagre，
	// 而我们把它的日志级别压到了 fatal —— 漏过去就是「选了 Pele 却静默拿到 Dagre」。
	if (!(await peleProbe)) {
		throw new PeleUnavailableError();
	}
	return peleEngine.render(request);
}
