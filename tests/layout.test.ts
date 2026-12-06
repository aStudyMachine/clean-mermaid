import { describe, expect, it } from "vitest";
import { isLayoutEngine, LAYOUTS, resolveLayout, type PeleAvailability } from "../src/layout";

const AVAILABILITY: readonly PeleAvailability[] = ["pending", "available", "unavailable"];

describe("isLayoutEngine", () => {
	it("accepts exactly the three layout values", () => {
		for (const layout of LAYOUTS) {
			expect(isLayoutEngine(layout)).toBe(true);
		}
		for (const bogus of ["dot", "Pele", "elk ", "", undefined, null, 1]) {
			expect(isLayoutEngine(bogus)).toBe(false);
		}
	});
});

describe("resolveLayout", () => {
	const base = { plain: false, defaultLayout: "elk" as const, pele: "available" as const };

	it("keeps elk and dagre whatever the host provides", () => {
		for (const pele of AVAILABILITY) {
			for (const wanted of ["elk", "dagre"] as const) {
				expect(resolveLayout({ ...base, wanted, pele })).toEqual({ layout: wanted, peleFallback: false });
			}
		}
	});

	it("uses pele while the host is still loading it or has it", () => {
		for (const pele of ["pending", "available"] as const) {
			expect(resolveLayout({ ...base, wanted: "pele", pele })).toEqual({ layout: "pele", peleFallback: false });
		}
	});

	it("falls back to the default layout when the host has no pele", () => {
		expect(resolveLayout({ ...base, wanted: "pele", defaultLayout: "dagre", pele: "unavailable" })).toEqual({
			layout: "dagre",
			peleFallback: true,
		});
	});

	it("never falls back to pele itself", () => {
		// 默认布局也是 pele（设置从支持 Pele 的宿主同步过来）时，回落到内置默认值。
		expect(resolveLayout({ ...base, wanted: "pele", defaultLayout: "pele", pele: "unavailable" })).toEqual({
			layout: "elk",
			peleFallback: true,
		});
	});

	it("keeps plain blocks on mermaid unless the resolved layout is pele", () => {
		expect(resolveLayout({ ...base, plain: true, wanted: "elk", pele: "available" })).toEqual({
			layout: "dagre",
			peleFallback: false,
		});
		expect(resolveLayout({ ...base, plain: true, wanted: "pele", pele: "available" })).toEqual({
			layout: "pele",
			peleFallback: false,
		});
		expect(resolveLayout({ ...base, plain: true, wanted: "pele", pele: "unavailable" })).toEqual({
			layout: "dagre",
			peleFallback: true,
		});
	});
});
