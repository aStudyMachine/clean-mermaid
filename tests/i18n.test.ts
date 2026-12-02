import { afterEach, describe, expect, it } from "vitest";
import { detectObsidianLanguage, pick, resolveLanguage } from "../src/i18n";

const globals = globalThis as unknown as Record<string, unknown>;
const savedNavigator = Object.getOwnPropertyDescriptor(globalThis, "navigator");

function stubBrowserLanguage(navigatorLanguage: string): void {
	Object.defineProperty(globals, "navigator", {
		value: { language: navigatorLanguage },
		configurable: true,
		writable: true,
	});
}

afterEach(() => {
	if (savedNavigator) {
		Object.defineProperty(globalThis, "navigator", savedNavigator);
	} else {
		delete globals.navigator;
	}
});

describe("resolveLanguage", () => {
	it("honours an explicit choice whatever Obsidian says", () => {
		expect(resolveLanguage("zh", "en")).toBe("zh");
		expect(resolveLanguage("en", "zh-cn")).toBe("en");
		expect(resolveLanguage("ja", "ko")).toBe("ja");
		expect(resolveLanguage("ko", "ja")).toBe("ko");
	});

	it("auto follows the Obsidian UI language, including regional variants", () => {
		expect(resolveLanguage("auto", "zh-cn")).toBe("zh");
		expect(resolveLanguage("auto", "zh-TW")).toBe("zh");
		expect(resolveLanguage("auto", "en")).toBe("en");
		expect(resolveLanguage("auto", "ja")).toBe("ja");
		expect(resolveLanguage("auto", "JA-JP")).toBe("ja");
		expect(resolveLanguage("auto", "ko-KR")).toBe("ko");
	});

	it("auto falls back to the browser language when Obsidian reports nothing", () => {
		stubBrowserLanguage("zh-CN");
		expect(resolveLanguage("auto", null)).toBe("zh");
		expect(resolveLanguage("auto", "")).toBe("zh");
		stubBrowserLanguage("en-GB");
		expect(resolveLanguage("auto", null)).toBe("en");
		stubBrowserLanguage("ja-JP");
		expect(resolveLanguage("auto", null)).toBe("ja");
		stubBrowserLanguage("ko-KR");
		expect(resolveLanguage("auto", "")).toBe("ko");
	});

	it("a UI language Obsidian did resolve is never second-guessed by the browser one", () => {
		stubBrowserLanguage("zh-CN");
		expect(resolveLanguage("auto", "fr")).toBe("en");
	});

	it("detectObsidianLanguage is what auto delegates to", () => {
		stubBrowserLanguage("en-US");
		expect(detectObsidianLanguage("zh")).toBe("zh");
	});
});

describe("pick", () => {
	it("selects by language", () => {
		const labels = ["More actions", "更多操作", "その他の操作", "추가 작업"] as const;
		expect(pick("en", ...labels)).toBe(labels[0]);
		expect(pick("zh", ...labels)).toBe(labels[1]);
		expect(pick("ja", ...labels)).toBe(labels[2]);
		expect(pick("ko", ...labels)).toBe(labels[3]);
	});
});
