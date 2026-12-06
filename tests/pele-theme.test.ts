import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { peleSeries, peleTheme, sourceThemeVariables, unmappedThemeFields } from "../src/pele-theme";
import { BUILTIN_THEMES } from "../src/themes";

describe("Pele theme mapping", () => {
	it("converts the four themes without changing their original data", () => {
		for (const theme of BUILTIN_THEMES) {
			const original = JSON.stringify(theme);
			const mapped = peleTheme(theme);
			expect(mapped["--pele-bg"]).toBe(theme.variables.background);
			expect(mapped["--pele-surface"]).toBe(theme.variables.primaryColor);
			expect(JSON.stringify(theme)).toBe(original);
		}
	});

	it("fills every main Pele variable even when the theme leaves it out", () => {
		// 兜底表必须齐全：少一个变量，深色主题下 Pele 就会跳回它自己的浅色默认值。
		const mapped = peleTheme({ id: "sparse", name: "Sparse", dark: true, builtin: false, variables: {} });
		for (const field of ["bg", "fg", "muted", "line", "surface", "surface-alt", "border", "accent", "error", "font", "radius"]) {
			expect(mapped[`--pele-${field}`]).toBeTruthy();
		}
		expect(mapped["--pele-bg"]).toBe("#1e1e24");
	});

	it("reports unsupported fields while accepting supported series palettes", () => {
		expect(unmappedThemeFields({ primaryColor: "red", pie1: "green", signalTextColor: "blue", customKey: true })).toEqual([
			"signalTextColor",
			"customKey",
		]);
	});

	it("uses sequence-specific colours", () => {
		const theme = { ...BUILTIN_THEMES[0], variables: { primaryColor: "red", actorBkg: "blue" } };
		expect(peleTheme(theme, true)["--pele-surface"]).toBe("blue");
	});

	it("lets a source alias override the built-in primary colour", () => {
		expect(peleTheme(BUILTIN_THEMES[0], false, { mainBkg: "red" })["--pele-surface"]).toBe("red");
	});

	it("maps each diagram's sequence palette to Pele variables", () => {
		const variables = { pie1: "red", git0: "blue", cScale0: "green" };
		expect(peleSeries(variables, "pie\n\"A\":1")["--pele-series-1"]).toBe("red");
		expect(peleSeries(variables, "gitGraph\ncommit")["--pele-series-1"]).toBe("blue");
		expect(peleSeries(variables, "gitGraph:\ncommit")["--pele-series-1"]).toBe("blue");
		expect(peleSeries(variables, "timeline\n2026 : A")["--pele-series-1"]).toBe("green");
	});

	it("merges frontmatter and multiple JSON5 init directives in source order", () => {
		const source = `---\nconfig:\n  themeVariables:\n    primaryColor: red\n    lineColor: gray\n---\n%%{init: {themeVariables: {primaryColor: 'blue'}}}%%\n%%{init: {themeVariables: {primaryColor: 'green'}}}%%\nflowchart TD\nA-->B`;
		expect(sourceThemeVariables(source)).toEqual({ primaryColor: "green", lineColor: "gray" });
	});

	it("ignores themeVariables it cannot parse and leaves the error to Pele", () => {
		expect(sourceThemeVariables("%%{init: {themeVariables: {primaryColor:}}}%%\nflowchart TD\nA-->B")).toEqual({});
	});

	it("bakes exactly the host variables that verify:takeover asserts against Obsidian", () => {
		// 宿主改名只会表现为颜色悄悄不对，所以 scripts/verify-takeover.mjs 逐个变量对着样式表断言。
		// 这里多烘一个、那边没跟上，断言就会漏掉它；反过来那边多列一个，断言则永远 FAIL。
		const script = readFileSync(new URL("../scripts/verify-takeover.mjs", import.meta.url), "utf8");
		const list = /const PELE_HOST_VARIABLES = \[([\s\S]*?)\];/.exec(script);
		expect(list).not.toBeNull();
		const asserted = (list?.[1].match(/"([^"]+)"/g) ?? []).map((item) => item.slice(1, -1));
		const baked = Object.keys(peleTheme({ id: "x", name: "x", builtin: false, dark: false, variables: {} }))
			// 这两个宿主不定义，是 Pele 脚本自带兜底的内部变量。
			.filter((name) => name !== "--pele-fg-on-light" && name !== "--pele-fg-on-dark")
			.map((name) => name.slice("--pele-".length));
		expect(baked.sort()).toEqual(asserted.sort());
	});
});
