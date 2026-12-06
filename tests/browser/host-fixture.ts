import DOMPurify from "dompurify";
import { initializePele, registerPeleProbe } from "../../src/renderer";

/**
 * 把提取出来的宿主 Pele 接进渲染层，复刻 Obsidian 1.15 里 `await loadMermaid()` 之后的状态。
 *
 * Pele 来自 `npm run extract-pele` 生成的 `obsidian-pele.min.js`（已 gitignore），页面用
 * `<script>` 加载后它就是全局 `pele`。净化用 DOMPurify 模拟宿主的 `sanitizeHTMLToDom`：配置照抄
 * Obsidian 1.15.1 交给 DOMPurify 的那一份（见 docs/obsidian-internals.md「宿主内置的 Pele」），
 * 但宿主实例的其余默认值无法从这里核实。桌面端的真实接线仍要在 Obsidian 里验收，这一页代替不了。
 */
export function initializeHostFixture(): void {
	if (!window.pele) {
		throw new Error("Run npm run extract-pele first");
	}
	registerPeleProbe(Promise.resolve(true));
	initializePele(
		window.pele,
		(svg) => {
			const fragment = DOMPurify.sanitize(svg, {
				RETURN_DOM_FRAGMENT: true,
				ALLOW_UNKNOWN_PROTOCOLS: true,
				FORBID_TAGS: ["style"],
				ADD_TAGS: ["iframe"],
				ADD_ATTR: ["frameborder", "allowfullscreen", "allow", "sandbox", "data-tooltip-position"],
			});
			const root = fragment?.querySelector("svg");
			if (!root) {
				throw new Error("Invalid SVG after sanitization");
			}
			return new XMLSerializer().serializeToString(root);
		},
	);
}
