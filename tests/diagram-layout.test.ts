import { describe, expect, it } from "vitest";
import { findDiagramFence, indexDiagramFences, normalizeDiagramSource } from "../src/diagram-layout";

describe("diagram layout identity", () => {
	const block = ["```mermaid", "graph TD", "    A --> B", "```"].join("\n");

	it("keeps the same identity when text or different diagrams are inserted above", () => {
		const other = block.replace("A --> B", "C --> D");
		const original = indexDiagramFences(block).get(0);
		expect(original).toBeDefined();
		expect(indexDiagramFences(`# Title\n\n${other}\n\n${block}`).get(7)).toEqual(original);
	});

	it("distinguishes identical blocks and normalizes the source across views", () => {
		const diagrams = indexDiagramFences(`${block}\r\n\r\n${block.replaceAll("\n", "\r\n")}`);
		expect(diagrams.get(0)?.source).toBe(normalizeDiagramSource("\ngraph TD\n    A --> B\n"));
		expect(diagrams.get(5)?.source).toBe(diagrams.get(0)?.source);
		expect(diagrams.get(5)?.id).not.toBe(diagrams.get(0)?.id);
	});

	it("skips fenced examples and handles longer fences and tildes", () => {
		const example = ["````markdown", block, "````"].join("\n");
		const tildeBlock = block.replaceAll("```", "~~~~");
		expect([...indexDiagramFences(`${example}\n\n${tildeBlock}`).keys()]).toEqual([7]);
	});

	it("keeps both editor text and the reading view's de-indented source", () => {
		const markdown = ["  ```mermaid", "  graph TD", "   A --> B", "  ```"].join("\n");
		expect(indexDiagramFences(markdown).get(0)).toMatchObject({
			source: "graph TD\n   A --> B",
			readingSource: "graph TD\n A --> B",
		});
	});

	it("ignores fence markers in indented code", () => {
		expect([...indexDiagramFences(`    \`\`\`\`markdown\n\n${block}`).keys()]).toEqual([2]);
	});

	it("indexes a fenced diagram inside a list item", () => {
		const indented = block.split("\n").map((line) => `    ${line}`).join("\n");
		const fences = indexDiagramFences(`1. Item\n\n${indented}\n\n${indented}`);
		const readingSource = "graph TD\n    A --> B";
		expect(findDiagramFence(fences, readingSource, 0, 5)).toEqual(fences.get(2));
		expect(findDiagramFence(fences, readingSource, 0, 10)).toBeUndefined();
		expect(findDiagramFence(fences, readingSource, 7, 10)).toEqual(fences.get(7));
	});
});
