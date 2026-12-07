import JSON5 from "json5";
import { parseDocument } from "yaml";
import { isPlainObject, SYSTEM_FONT_STACK, type ThemeDefinition } from "./themes";

/**
 * Mermaid 主题（`themeVariables`）到 Pele 配色的近似映射。
 *
 * Pele 不认 `themeVariables`（实测 `primaryColor` 写了等于没写），只认十几个 `--pele-*` 变量。
 * 这里把能对应的键对应过去；对应不上的由 `unmappedThemeFields` 报给设置页。映射是近似的，
 * 不承诺与 mermaid 下逐像素一致（docs/adr/0006-pele-as-optional-layout.md）。
 */

/** Pele 变量名（去掉前缀）→ 可作为来源的 Mermaid 主题键，先找到的先用。 */
const COLOR_FIELDS: Record<string, string[]> = {
	bg: ["background"],
	fg: ["primaryTextColor", "nodeTextColor", "textColor"],
	muted: ["titleColor", "secondaryTextColor"],
	line: ["lineColor"],
	surface: ["primaryColor", "mainBkg"],
	"surface-alt": ["secondaryColor", "clusterBkg", "tertiaryColor"],
	border: ["primaryBorderColor", "nodeBorder", "clusterBorder"],
	accent: ["primaryBorderColor", "nodeBorder"],
	error: ["errorBkgColor"],
};

/** 时序图的节点色在 Mermaid 里是另一组键。 */
const SEQUENCE_FIELDS: Record<string, string[]> = {
	surface: ["actorBkg"],
	border: ["actorBorder"],
	fg: ["actorTextColor"],
	line: ["signalColor"],
};

/** 主题里映射得到 Pele 变量的键；其余键在 Pele 下没有落点。 */
const SUPPORTED_FIELDS = new Set<string>([
	...Object.values(COLOR_FIELDS).flat(),
	...Object.values(SEQUENCE_FIELDS).flat(),
	"fontFamily",
	"fontSize",
]);

/**
 * 只返回输入里实际写了的字段，所以源码里的别名（如 `mainBkg`）也能盖过主题的默认值。
 */
export function peleThemeOverrides(
	variables: Record<string, unknown>,
	sequence = false,
): Record<string, string> {
	const result: Record<string, string> = {};
	for (const [key, fields] of Object.entries(COLOR_FIELDS)) {
		const preferred = sequence ? (SEQUENCE_FIELDS[key] ?? []) : [];
		const value = [...preferred, ...fields]
			.map((field) => variables[field])
			.find((item) => typeof item === "string" && item.trim());
		if (typeof value === "string") {
			result[`--pele-${key}`] = value;
		}
	}
	if (typeof variables.fontFamily === "string") {
		result["--pele-font"] = variables.fontFamily;
	}
	return result;
}

/** 三类图各有自己的序列调色板键，其余图种（timeline、journey 等）共用 `cScale`。 */
function seriesField(source: string): (index: number) => string {
	if (/^\s*pie(?:\s|$)/m.test(source)) {
		return (index) => `pie${index + 1}`;
	}
	if (/^\s*gitGraph(?:\s|:|$)/m.test(source)) {
		return (index) => `git${index}`;
	}
	return (index) => `cScale${index}`;
}

/** 把当前图种的序列调色板转成 `--pele-series-1..8`。 */
export function peleSeries(variables: Record<string, unknown>, source: string): Record<string, string> {
	const field = seriesField(source);
	const result: Record<string, string> = {};
	for (let index = 0; index < 8; index++) {
		const value = variables[field(index)];
		if (typeof value === "string") {
			result[`--pele-series-${index + 1}`] = value;
		}
	}
	return result;
}

/** 兜底色表：主题没写的键也得有值，否则 Pele 用它自己的默认配色，深色主题下会跳回浅色。 */
const FALLBACK: Record<"light" | "dark", Record<string, string>> = {
	light: {
		"--pele-bg": "#ffffff",
		"--pele-fg": "#3f3f46",
		"--pele-muted": "#52525b",
		"--pele-line": "#a1a1aa",
		"--pele-surface": "#f1effc",
		"--pele-surface-alt": "#f4f2ff",
		"--pele-border": "#c4b5fd",
		"--pele-accent": "#c4b5fd",
		"--pele-error": "#e45756",
	},
	dark: {
		"--pele-bg": "#1e1e24",
		"--pele-fg": "#e4e4e7",
		"--pele-muted": "#a1a1aa",
		"--pele-line": "#71717a",
		"--pele-surface": "#2c2c38",
		"--pele-surface-alt": "#26262e",
		"--pele-border": "#8b7de0",
		"--pele-accent": "#8b7de0",
		"--pele-error": "#e45756",
	},
};

const SERIES_PALETTE = ["#4c78a8", "#f58518", "#54a24b", "#e45756", "#72b7b2", "#eeca3b", "#b279a2", "#9d755d"];

/** 一份主题在 Pele 下的完整变量表：兜底 → 主题 → 源码覆盖，后面的盖前面的。 */
export function peleTheme(
	theme: ThemeDefinition,
	sequence = false,
	overrides: Record<string, unknown> = {},
): Record<string, string> {
	const series = Object.fromEntries(SERIES_PALETTE.map((value, index) => [`--pele-series-${index + 1}`, value]));
	return {
		...FALLBACK[theme.dark ? "dark" : "light"],
		...series,
		"--pele-fg-on-light": "#1f1f1f",
		"--pele-fg-on-dark": "#ffffff",
		"--pele-critical": "#e45756",
		// Pele 的量尺寸与绘制必须用同一串字体：运行时会把这里解析成具体字体栈，两处共用。
		"--pele-font": SYSTEM_FONT_STACK,
		"--pele-font-mono": "monospace",
		"--pele-radius": "4px",
		"--pele-title-weight": "bold",
		"--pele-heading-weight": "bold",
		"--pele-bold-weight": "bold",
		...peleThemeOverrides(theme.variables, sequence),
		...peleThemeOverrides(overrides, sequence),
	};
}

/** 在 Pele 下没有落点的主题键，按用户书写顺序；设置页拿它提示用户。 */
export function unmappedThemeFields(variables: Record<string, unknown>): string[] {
	return Object.keys(variables).filter(
		(key) => !SUPPORTED_FIELDS.has(key) && !/^(?:pie[1-8]|git[0-7]|cScale[0-7])$/.test(key),
	);
}

/**
 * 源码里写的 `themeVariables`：frontmatter 的 `config:` 在前，多条 `%%{init}%%` 按出现顺序覆盖，
 * 与 Pele 自己合并配置的顺序一致。Pele 会忽略这些值，得由我们读出来再走映射。
 * 解析不了的交给 Pele 统一报错，这里当没写。
 */
export function sourceThemeVariables(source: string): Record<string, unknown> {
	const result: Record<string, unknown> = {};
	const add = (config: unknown): void => {
		if (!isPlainObject(config) || !isPlainObject(config.themeVariables)) {
			return;
		}
		Object.assign(result, config.themeVariables);
	};

	const header = /^\s*---\s*\r?\n([\s\S]*?)\r?\n---\s*(?:\r?\n|$)/.exec(source);
	if (header) {
		const document_ = parseDocument(header[1]);
		if (document_.errors.length === 0) {
			const value: unknown = document_.toJS({ maxAliasCount: 100 });
			if (isPlainObject(value)) {
				add(value.config);
			}
		}
	}
	for (const match of source.matchAll(/%%\{\s*(?:init|initialize)\s*:\s*([\s\S]*?)\}%%/gi)) {
		try {
			add(JSON5.parse(match[1]));
		} catch {
			// 语法错误交给 Pele 统一报告。
		}
	}
	return result;
}
