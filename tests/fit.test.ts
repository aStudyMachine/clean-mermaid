import { describe, expect, it } from "vitest";
import {
	clamp,
	computeFit,
	computeViewerWindowSize,
	normalizeFitMode,
	MAX_SCALE,
	MIN_SCALE,
	type FitInput,
	type ViewerWindowSizeInput,
} from "../src/fit";

const input = (over: Partial<FitInput> = {}): FitInput => ({
	naturalW: 400,
	naturalH: 100,
	containerW: 800,
	viewportH: 1000,
	mode: "contain",
	maxUpscale: 1.5,
	maxHeightRatio: 0.8,
	...over,
});

describe("clamp", () => {
	it("pins values to both ends", () => {
		expect(clamp(5, 1, 3)).toBe(3);
		expect(clamp(0, 1, 3)).toBe(1);
		expect(clamp(2, 1, 3)).toBe(2);
	});
});

describe("computeFit", () => {
	it("fits width but respects the upscale ceiling", () => {
		// 800 / 400 = 2，被 maxUpscale 1.5 截住。
		expect(computeFit(input())).toBeCloseTo(1.5, 10);
		expect(computeFit(input({ maxUpscale: 3 }))).toBeCloseTo(2, 10);
	});

	it("shrinks to fit the width when no upscaling is needed", () => {
		// 800 / 1600 = 0.5。
		expect(computeFit(input({ naturalW: 1600, naturalH: 400 }))).toBeCloseTo(0.5, 10);
	});

	it("caps tall diagrams at the max share of the viewport", () => {
		// maxHeight = 1000 * 0.8 = 800，于是 800 / 2000 = 0.4 压过按宽度缩放的 2。
		expect(computeFit(input({ naturalH: 2000 }))).toBeCloseTo(0.4, 10);
	});

	it("keeps natural size in raw mode and never upscales", () => {
		expect(computeFit(input({ mode: "raw" }))).toBe(1);
		// raw 模式仍会缩小超高的图，因为高度上限对所有模式都生效。
		expect(computeFit(input({ mode: "raw", naturalH: 5000 }))).toBeCloseTo(0.16, 10);
		// 比面板窄的图不会被放大。
		expect(computeFit(input({ mode: "raw", naturalW: 100, naturalH: 50, containerW: 800 }))).toBe(1);
	});

	it("fits both dimensions at once", () => {
		// min(800/400, 800/1200) = 0.6667。
		expect(computeFit(input({ naturalH: 1200 }))).toBeCloseTo(8 / 12, 10);
	});

	it("never uses less than 120px of height allowance", () => {
		// 视口极小：maxHeight 兜底到 120，所以 120 / 300 = 0.4。
		expect(computeFit(input({ viewportH: 10, naturalH: 300 }))).toBeCloseTo(0.4, 10);
	});

	it("stays inside the zoom limits", () => {
		const smallest = computeFit(input({ naturalW: 100, naturalH: 100000, containerW: 100, viewportH: 100 }));
		expect(smallest).toBe(MIN_SCALE);
		const biggest = computeFit(input({ naturalW: 1, naturalH: 1, containerW: 800, maxUpscale: 99 }));
		expect(biggest).toBeLessThanOrEqual(MAX_SCALE);
		expect(biggest).toBe(MAX_SCALE);
	});

	it("falls back to 1 for inputs that cannot be measured", () => {
		expect(computeFit(input({ naturalW: 0 }))).toBe(1);
		expect(computeFit(input({ naturalH: 0 }))).toBe(1);
		expect(computeFit(input({ containerW: 0 }))).toBe(1);
	});
});

describe("normalizeFitMode", () => {
	it("preserves natural size and maps both old fit modes to the combined option", () => {
		expect(normalizeFitMode("raw")).toBe("raw");
		for (const mode of ["width", "viewport", "contain", undefined]) {
			expect(normalizeFitMode(mode)).toBe("contain");
		}
	});
});

const viewerInput = (over: Partial<ViewerWindowSizeInput> = {}): ViewerWindowSizeInput => ({
	viewportW: 1920,
	viewportH: 1080,
	minW: 480,
	minH: 360,
	widthRatio: 0.92,
	heightRatio: 0.88,
	...over,
});

describe("computeViewerWindowSize", () => {
	it("fills the viewport cap, whatever the diagram size", () => {
		// 1920 * 0.92 = 1766.4 → 1766；1080 * 0.88 = 950.4 → 950。
		expect(computeViewerWindowSize(viewerInput())).toEqual({ width: 1766, height: 950 });
	});

	it("never goes below the minimum window size", () => {
		// 500 * 0.92 = 460、400 * 0.88 = 352，都够不着最小值。
		expect(computeViewerWindowSize(viewerInput({ viewportW: 500, viewportH: 400 }))).toEqual({
			width: 480,
			height: 360,
		});
	});

	it("lets the minimum win over a very small viewport", () => {
		// 视口极小时宁可让窗口略溢出，也不把工具栏挤到不可用。
		expect(computeViewerWindowSize(viewerInput({ viewportW: 320, viewportH: 240 }))).toEqual({
			width: 480,
			height: 360,
		});
	});

	it("rounds to whole pixels", () => {
		// 1001 * 0.92 = 920.92 → 921；701 * 0.88 = 616.88 → 617。
		expect(computeViewerWindowSize(viewerInput({ viewportW: 1001, viewportH: 701 }))).toEqual({
			width: 921,
			height: 617,
		});
	});
});
