// 仅开发期用：把「接管依赖的 Obsidian 侧事实」逐条断言一遍，升级 Obsidian 后先跑它。
//
// 与 scripts/scan-asar.mjs 的分工：那个按任意关键词检索、给人看上下文；这个是一份固定的断言清单，
// 对应 docs/obsidian-internals.md 里每条结论，直接给 PASS/FAIL，用来判断「升级后结论是否仍成立、
// 要不要改接管」。任一项 FAIL 都说明文档某条结论作废，先重新检索再动代码。
//
// 用法：node scripts/verify-takeover.mjs [<obsidian.asar>] [--allow-stale]
// 不传路径时自动取本机**实际运行**的那份；传了比它旧的会拦下来（原因见 scripts/obsidian-asar.mjs）。
import { openAsar, parseFlags } from "./obsidian-asar.mjs";

const USAGE = "node scripts/verify-takeover.mjs [\"<obsidian.asar>\"] [--allow-stale]";

/** [说明, 片段、正则或返回匹配次数的检查函数] */
const SHARED_CHECKS = [
	// —— 阅读视图接管
	["阅读视图：官方按 code.language-mermaid 扫描", ['findAll("code.language-mermaid")']],
	["代码块处理器把 <pre> 换成 div.block-language-<lang>", [/createDiv\("block-language-"\+\w+\)/]],
	["同语言重复注册抛异常（main.ts 保留 try/catch 的依据）", ["Code block postprocessor for language "]],
	["sortOrder 生效：postProcessors 升序排序（-100 因此排在官方之前）", [/\.sort\(\((\w+),(\w+)\)=>\(\1\.sortOrder\|\|0\)-\(\2\.sortOrder\|\|0\)\)/]],
	// —— 实时预览接管
	["部件类名由 cm-lang-<lang> 拼出（WIDGET_SELECTOR 仍匹配）", [/markdown-rendered cm-lang-"\+\w+\)/]],
	["mermaid 在部件里被硬编码直调，注册表查不到", [/createEl\("code","language-"\+(\w+)\).{0,80}(?:"mermaid"===\1|\1==="mermaid")/]],
	["canRenderLang 对 mermaid 恒真", [/canRenderLang\((\w+)\)\{return (?:"mermaid"===\1|\1==="mermaid")\|\|(?:"query"===\1|\1==="query")/]],
	["官方输出容器是 div.mermaid", ['createDiv("mermaid")']],
	["悬浮操作条 .embed-actions", ["embed-actions"]],
	// —— 同帧接管
	["CodeMirror measure() 调 docViewUpdate", ["this.docViewUpdate()"]],
	["docViewUpdate 派发到 view 插件上同名方法", [/docViewUpdate\(\)\{.{0,140}\b\w+\.docViewUpdate\(this\)/]],
	// —— 样式竞争（styles.css 里提特异性的依据）
	["阅读视图 img 规则 .markdown-rendered img", [".markdown-rendered img"]],
	["实时预览 img 规则 .markdown-source-view.mod-cm6 img", [".markdown-source-view.mod-cm6 img"]],
	// —— 主题 / 模态框
	["深色类挂在 body 上", ["body.theme-dark"]],
	["modal 背景取 --modal-background", [/background-color:\s*var\(--modal-background\)/]],
	["遮罩色 --background-modifier-cover", ["--background-modifier-cover:"]],
	// —— 阅读视图的图片灯箱（imageify / plain 的 <img> 会被它劫走）
	["灯箱黑底 --lightbox-background", ["--lightbox-background: black"]],
	["灯箱容器 lightbox-bg", ['createDiv("lightbox-bg")']],
	["灯箱让路口 defaultPrevented", ["defaultPrevented"]],
	["灯箱委托选择器 img,video", [/\.on\("click","img,video",(\w+)\),\w+\.on\("contextmenu","img,video",\1\)/]],
];

const LEGACY_CHECKS = [
	["信任键 mermaid-vault-trust", ['"mermaid-vault-trust"']],
	["未信任守卫 mermaid-wrapper is-guarded", ['createDiv("mermaid-wrapper is-guarded")']],
	["内置 Mermaid 11.13.0", ["mermaid@11.13.0"]],
];

/**
 * 插件烘进 Pele SVG 的、由宿主样式表提供的 `--pele-*` 变量（去掉前缀）。
 * 与 `src/pele-theme.ts` 的 `peleTheme()` 一一对应，由 `tests/pele-theme.test.ts` 守着不让两边走散。
 * `--pele-fg-on-light` / `--pele-fg-on-dark` 不在其中：宿主不定义它们，是 Pele 脚本自带兜底的内部变量。
 */
const PELE_HOST_VARIABLES = [
	"bg", "fg", "muted", "line", "surface", "surface-alt", "border", "accent", "critical", "error",
	"font", "font-mono", "radius", "title-weight", "heading-weight", "bold-weight",
	"series-1", "series-2", "series-3", "series-4", "series-5", "series-6", "series-7", "series-8",
];
/** 同一条 `body,.mermaid{…}` 规则里逐个变量都有定义（`--pele-x:`）。 */
const PELE_CSS_RULE = new RegExp(
	"body,\\.mermaid\\{" + PELE_HOST_VARIABLES.map((name) => `(?=[^}]*--pele-${name}:)`).join(""),
);

function countPeleSanitizer(buffer) {
	// 在 app.js 内核对函数名，避免 quicklook.js 的同类回调干扰。
	const header = JSON.parse(buffer.subarray(16, 16 + buffer.readUInt32LE(12)).toString("utf8"));
	const entry = header.files?.["app.js"];
	if (entry?.offset === undefined) {
		return 0;
	}
	const start = 8 + buffer.readUInt32LE(4) + Number(entry.offset);
	const app = buffer.subarray(start, start + entry.size).toString("latin1");
	const exported = /sanitizeHTMLToDom:\(\)=>([\w$]+)(?=[,}])/.exec(app)?.[1];
	const callbacks = app.matchAll(/sanitize:([\w$]+)=>\{let [\w$]+=([\w$]+)\(\1\);/g);
	return Array.from(callbacks).filter((match) => match[2] === exported).length;
}

const PELE_CHECKS = [
	["官方渲染器加载 lib/pele.min.js", ['("/lib/pele.min.js")']],
	["不再读取旧信任键或渲染未信任守卫", ['"mermaid-vault-trust"', 'createDiv("mermaid-wrapper is-guarded")'], 0],
	// —— 插件「Pele」布局依赖的宿主入口（src/main.ts 的 probePele）；任一项 FAIL 就会让 Pele 图整体回落
	["loadMermaid 等 Pele 脚本加载完才返回并装上 window.mermaid", [/(\w+)=\w+\("\/lib\/pele\.min\.js"\)[\s\S]{0,1600}?async function \w+\(\)\{return await \1\.promise,window\.mermaid/g]],
	["Pele 脚本以顶层全局 pele 暴露（插件读的就是它）", ['"use strict";var pele=']],
	// 顶层 var 只在普通脚本（非 module）下才成为 window 上的全局；宿主若改成模块加载，这里先 FAIL
	["Pele 以普通脚本加载（默认 text/javascript 而非 module），顶层 var 才成为全局", [/function \w+\(\w+,\w+="text\/javascript"\)\{return new Promise\(\(\w+,\w+\)=>\{let \w+=document\.createElement\("script"\);\w+\.type=\w+,\w+\.src=\w+/g]],
	// —— 消毒口径（src/main.ts 的 probePele 用公开的 sanitizeHTMLToDom）：官方也是先消毒再用，且用的就是它
	["官方把 pele.render 的 svg 先消毒再用", [/\{svg:(\w+),mermaidType:\w+\}=pele\.render\(\w+,\{[^{}]{0,200}\}\),(\w+)=\w+\(\1\)\.firstChild/g]],
	["官方渲染器消毒 Pele 输出用的就是公开的 sanitizeHTMLToDom", [countPeleSanitizer]],
	// —— 主题映射（src/pele-theme.ts 把这些 --pele-* 烘进 SVG）；宿主改名只会表现为颜色悄悄不对
	["样式表在 body, .mermaid 上定义插件烘焙的全部 --pele-* 变量", [PELE_CSS_RULE]],
];

const { allowStale, positional } = parseFlags(process.argv.slice(2));
const given = positional[0]?.toLowerCase().endsWith(".asar") ? positional[0] : undefined;
const { path: asarPath, version, buffer } = openAsar(given, { allowStale, usage: USAGE });
const text = buffer.toString("latin1");

console.log(`asar: ${asarPath}`);
console.log(`Obsidian 版本: ${version} | bytes: ${buffer.length}\n`);

if (version === "未知") {
	console.error("无法识别 Obsidian 版本，不能确定宿主的 Mermaid 渲染路径。");
	process.exit(1);
}
const [major, minor] = version.split(".").map(Number);
const usesPele = major > 1 || (major === 1 && minor >= 15);
const checks = [...SHARED_CHECKS, ...(usesPele ? PELE_CHECKS : LEGACY_CHECKS)];

/** 片段的出现次数。带捕获组的正则用 `g` 标记走 matchAll —— `split` 会把捕获组也算进结果。 */
function count(needle) {
	if (typeof needle === "function") {
		return needle(buffer);
	}
	if (needle instanceof RegExp && needle.global) {
		return Array.from(text.matchAll(needle)).length;
	}
	return text.split(needle).length - 1;
}

let failed = 0;
for (const [name, needles, exactCount] of checks) {
	const counts = needles.map(count);
	const ok = counts.every((count) => exactCount === undefined ? count > 0 : count === exactCount);
	if (!ok) {
		failed++;
	}
	console.log(`${ok ? "PASS" : "FAIL"}  ${name}  [${counts.join(", ")}]`);
}

console.log(
	failed === 0
		? `\n全部通过（${checks.length} 项）：接着按 CONTRIBUTING.md 在干净库实测接管。`
		: `\n失败 ${failed} 项：先按 docs/obsidian-internals.md 重新检索这些片段，再决定怎么改接管。`,
);
process.exitCode = failed === 0 ? 0 : 1;
