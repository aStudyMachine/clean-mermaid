import { mkdirSync, writeFileSync } from "node:fs";
import { openAsar, parseFlags } from "./obsidian-asar.mjs";

// 从本机实际运行的 Obsidian 包里取出内置的 Pele，供 tests/browser/pele.html 验证页使用。
// 只供本机验证：不打包、不发布，也不改写宿主运行时。产物已被 .gitignore 的 `tests/browser/*.js` 覆盖。
const { allowStale, positional } = parseFlags(process.argv.slice(2));
const { buffer, version } = openAsar(positional[0], { allowStale });
const tree = JSON.parse(buffer.subarray(16, 16 + buffer.readUInt32LE(12)).toString("utf8"));
const entry = tree.files?.lib?.files?.["pele.min.js"];
if (!entry || entry.offset === undefined) {
	throw new Error("所选 Obsidian 包里没有 lib/pele.min.js（需要 1.15 及以上）");
}
const start = 8 + buffer.readUInt32LE(4) + Number(entry.offset);
const bytes = buffer.subarray(start, start + entry.size);
if (!bytes.subarray(0, 200).toString().includes("Pele")) {
	throw new Error("lib/pele.min.js 的文件头不像 Pele");
}
mkdirSync("tests/browser", { recursive: true });
writeFileSync("tests/browser/obsidian-pele.min.js", bytes);
console.log(`Obsidian ${version}: ${bytes.subarray(0, 100).toString().split("\n")[0]}`);
