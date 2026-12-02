import { createHash } from "crypto";
import type { TFile } from "obsidian";

export interface DiagramIdentity {
	file: TFile;
	id: string;
}

interface DiagramFence {
	id: string;
	source: string;
	readingSource: string;
}

/** 用围栏内的代码识别图表。同一笔记内源码相同的块再按出现次序区分。 */
export function indexDiagramFences(markdown: string): Map<number, DiagramFence> {
	const diagrams = new Map<number, DiagramFence>();
	const occurrences = new Map<string, number>();
	const lines = markdown.split(/\r?\n/);
	let opening: { line: number; marker: string; indent: number; mermaid: boolean } | undefined;

	for (const [line, text] of lines.entries()) {
		const fence = text.match(/^([ \t]*)(`{3,}|~{3,})(.*)$/);
		if (!fence) {
			continue;
		}
		const [, indent, marker, info] = fence;
		if (opening && opening.indent > 3 && indent.length <= 3 && info.trim()) {
			// 已离开前面的缩进块，这一行可能开启顶层围栏。
			opening = undefined;
		}
		if (!opening) {
			opening = { line, marker, indent: indent.length, mermaid: /^mermaid(?:\s|$)/i.test(info.trimStart()) };
			continue;
		}
		if (marker[0] !== opening.marker[0] || marker.length < opening.marker.length || info.trim()) {
			continue;
		}
		if (opening.mermaid) {
			const body = lines.slice(opening.line + 1, line);
			const source = normalizeDiagramSource(body.join("\n"));
			// 阅读视图会逐行剥掉围栏的缩进，实时预览读取的是编辑器原文。
			const leadingSpaces = new RegExp(`^ {0,${opening.indent}}`);
			const readingSource = opening.indent
				? normalizeDiagramSource(body.map((text) => text.replace(leadingSpaces, "")).join("\n"))
				: source;
			const hash = createHash("sha256").update(source).digest("hex");
			const ordinal = (occurrences.get(hash) ?? 0) + 1;
			occurrences.set(hash, ordinal);
			diagrams.set(opening.line, { source, readingSource, id: `${hash}:${ordinal}` });
		}
		opening = undefined;
	}
	return diagrams;
}

export function normalizeDiagramSource(source: string): string {
	return source.replace(/\r\n/g, "\n").trim();
}

export function findDiagramFence(
	fences: ReadonlyMap<number, DiagramFence>,
	source: string,
	start: number,
	end: number,
): DiagramFence | undefined {
	const normalized = normalizeDiagramSource(source);
	const matches = (fence: DiagramFence) => fence.source === normalized || fence.readingSource === normalized;
	const direct = fences.get(start);
	if (direct && matches(direct)) {
		return direct;
	}
	if (end <= start) {
		return undefined;
	}
	// 列表里的卡片可能拿到整个列表的区间，只采用唯一匹配的围栏。
	let match: DiagramFence | undefined;
	for (const [line, fence] of fences) {
		if (line > end) break;
		if (line <= start || !matches(fence)) continue;
		if (match) return undefined;
		match = fence;
	}
	return match;
}
