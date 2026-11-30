import { describe, expect, it } from "vitest";
import locate from "./index.js";

describe("locate", () => {
	it("returns null when there is no opening ---", () => {
		expect(locate("# body\n")).toBeNull();
	});

	it("returns null when the block never closes", () => {
		expect(locate("---\nstatus: approved\nbody\n")).toBeNull();
	});

	it("addresses each line by offsets on the original string", () => {
		const content = "---\nscope: src/x\nalignment: aligned\n---\nbody\n";
		const block = locate(content);
		if (block === null) throw new Error("expected a block");
		expect(block.insertAt).toBe(4);
		expect(block.eol).toBe("\n");
		expect(block.yaml).toBe("\nscope: src/x\nalignment: aligned");
		expect(block.lines.map((line) => content.slice(line.start, line.end))).toEqual([
			"scope: src/x",
			"alignment: aligned",
		]);
		const [first] = block.lines;
		expect(content.slice(0, first?.termEnd)).toBe("---\nscope: src/x\n");
	});

	it("reports CRLF endings and keeps the \\r out of each line's text", () => {
		const content = "---\r\nscope: src/x\r\n---\r\n";
		const block = locate(content);
		if (block === null) throw new Error("expected a block");
		expect(block.eol).toBe("\r\n");
		expect(block.lines.map((line) => line.text)).toEqual(["scope: src/x"]);
		expect(block.yaml).not.toContain("\r");
	});

	it("keeps offsets correct after a BOM and leading whitespace", () => {
		const content = "﻿\n  ---\nstatus: approved\n---\n";
		const block = locate(content);
		if (block === null) throw new Error("expected a block");
		const [line] = block.lines;
		expect(content.slice(line?.start, line?.end)).toBe("status: approved");
		expect(content.slice(0, block.insertAt).endsWith("---\n")).toBe(true);
	});

	it("gives an empty block no lines", () => {
		const block = locate("---\n---\nbody\n");
		expect(block?.lines).toEqual([]);
	});
});
