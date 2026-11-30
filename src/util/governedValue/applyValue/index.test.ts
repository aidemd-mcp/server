import { describe, expect, it, vi } from "vitest";
import rewriteFieldLine from "../rewriteFieldLine/index.js";
import applyValue from "./index.js";

vi.mock("../rewriteFieldLine/index.js", async (importOriginal) => {
	const original = await importOriginal<typeof import("../rewriteFieldLine/index.js")>();
	return { default: vi.fn(original.default) };
});

/** Splits on any line terminator so two texts can be compared line by line. */
function linesOf(text: string): string[] {
	return text.split(/\r?\n/);
}

/** Number of lines that differ between two texts that hold the same number of lines. */
function differingLines(before: string, after: string): number {
	const a = linesOf(before);
	const b = linesOf(after);
	return b.filter((line, index) => line !== a[index]).length;
}

function applyOk(args: Parameters<typeof applyValue>[0]) {
	const result = applyValue(args);
	if (result.status !== "ok") throw new Error(`expected ok, got refused: ${result.reason}`);
	return result;
}

describe("applyValue — changes", () => {
	it("lowers an intent spec's approval from approved to proposed", () => {
		const content = "---\nscope: src/x\nalignment: aligned\napproval: approved\n---\nbody\n";
		const result = applyOk({ content, kind: "intent-spec", field: "approval", value: "proposed" });
		expect(result.changed).toBe(true);
		expect(result.content).toBe("---\nscope: src/x\nalignment: aligned\napproval: proposed\n---\nbody\n");
		expect(differingLines(content, result.content)).toBe(1);
	});

	it("inserts approval: proposed into a spec that records none, after the alignment line", () => {
		const content = "---\nscope: src/x\nalignment: aligned\ndescription: d\n---\n";
		const result = applyOk({ content, kind: "intent-spec", field: "approval", value: "proposed" });
		expect(result.changed).toBe(true);
		expect(result.content).toBe("---\nscope: src/x\nalignment: aligned\napproval: proposed\ndescription: d\n---\n");
		expect(linesOf(result.content)).toHaveLength(linesOf(content).length + 1);
	});

	it("moves a legacy status alignment to alignment: unreviewed", () => {
		const content = "---\nscope: src/x\nstatus: aligned\n---\n";
		const result = applyOk({ content, kind: "intent-spec", field: "alignment", value: "unreviewed" });
		expect(result.changed).toBe(true);
		expect(result.content).toBe("---\nscope: src/x\nalignment: unreviewed\n---\n");
		expect(differingLines(content, result.content)).toBe(1);
	});

	it("re-records a legacy value under the new name even when the value is the same", () => {
		const content = "---\nstatus: aligned\n---\n";
		const result = applyOk({ content, kind: "intent-spec", field: "alignment", value: "aligned" });
		expect(result.changed).toBe(true);
		expect(result.content).toBe("---\nalignment: aligned\n---\n");
	});

	it.each(["plan", "brief", "todo"] as const)("lowers an approved %s to proposed", (kind) => {
		const content = "---\nstatus: approved\nintent: >\n  x\n---\n";
		const result = applyOk({ content, kind, field: "status", value: "proposed" });
		expect(result.changed).toBe(true);
		expect(result.content).toBe("---\nstatus: proposed\nintent: >\n  x\n---\n");
		expect(differingLines(content, result.content)).toBe(1);
	});

	it("keeps CRLF terminators on a replace and on an insert", () => {
		const replaced = applyOk({
			content: "---\r\napproval: approved\r\n---\r\n",
			kind: "intent-spec",
			field: "approval",
			value: "proposed",
		});
		expect(replaced.content).toBe("---\r\napproval: proposed\r\n---\r\n");

		const inserted = applyOk({
			content: "---\r\nscope: src/x\r\nalignment: aligned\r\n---\r\n",
			kind: "intent-spec",
			field: "approval",
			value: "proposed",
		});
		expect(inserted.content).toBe("---\r\nscope: src/x\r\nalignment: aligned\r\napproval: proposed\r\n---\r\n");
		expect(inserted.content.replace(/\r\n/g, "")).not.toContain("\n");
	});

	it("changes only the governed line it was asked about when both governed lines exist", () => {
		const content = "---\nscope: src/x\nalignment: aligned\napproval: approved\n---\n";
		const alignment = applyOk({ content, kind: "intent-spec", field: "alignment", value: "misaligned" });
		expect(differingLines(content, alignment.content)).toBe(1);
		expect(alignment.content).toContain("approval: approved");

		const approval = applyOk({ content, kind: "intent-spec", field: "approval", value: "proposed" });
		expect(differingLines(content, approval.content)).toBe(1);
		expect(approval.content).toContain("alignment: aligned");
	});
});

describe("applyValue — no change", () => {
	it("returns the same content with changed false when the value is already held", () => {
		const content = "---\napproval: proposed # waiting\n---\nbody\n";
		const result = applyOk({ content, kind: "intent-spec", field: "approval", value: "proposed" });
		expect(result).toEqual({ status: "ok", content, changed: false });
	});
});

describe("applyValue — refusals", () => {
	it("refuses unparsable frontmatter", () => {
		const result = applyValue({
			content: "---\napproval: proposed\napproval: approved\n---\n",
			kind: "intent-spec",
			field: "approval",
			value: "proposed",
		});
		expect(result).toMatchObject({ status: "refused", reason: "unparsable" });
	});

	it("refuses an alignment recorded under both names", () => {
		const result = applyValue({
			content: "---\nalignment: unreviewed\nstatus: aligned\n---\n",
			kind: "intent-spec",
			field: "alignment",
			value: "aligned",
		});
		expect(result).toMatchObject({ status: "refused", reason: "ambiguous" });
	});

	it("does not call approval ambiguous because of a status line", () => {
		const result = applyValue({
			content: "---\nalignment: unreviewed\nstatus: aligned\napproval: approved\n---\n",
			kind: "intent-spec",
			field: "approval",
			value: "proposed",
		});
		expect(result).toMatchObject({ status: "ok", changed: true });
	});

	it("refuses content with no frontmatter", () => {
		const result = applyValue({ content: "body only\n", kind: "plan", field: "status", value: "proposed" });
		expect(result).toMatchObject({ status: "refused", reason: "no-frontmatter" });
	});

	it("refuses a multi-line governed value", () => {
		const result = applyValue({
			content: "---\nstatus: >\n  approved\n---\n",
			kind: "plan",
			field: "status",
			value: "proposed",
		});
		expect(result).toMatchObject({ status: "refused", reason: "multi-line" });
	});

	it("refuses when the rewritten text would not read back as the value", () => {
		vi.mocked(rewriteFieldLine).mockReturnValueOnce("---\napproval: sideways\n---\n");
		const result = applyValue({
			content: "---\napproval: approved\n---\n",
			kind: "intent-spec",
			field: "approval",
			value: "proposed",
		});
		expect(result).toMatchObject({ status: "refused", reason: "unverified" });
	});
});

describe("applyValue — caller bugs", () => {
	it("throws when the kind does not carry the field", () => {
		expect(() =>
			applyValue({ content: "---\nstatus: approved\n---\n", kind: "plan", field: "approval", value: "proposed" }),
		).toThrow(/does not carry/);
		expect(() =>
			applyValue({ content: "---\nalignment: aligned\n---\n", kind: "intent-spec", field: "status", value: "proposed" }),
		).toThrow(/does not carry/);
	});

	it("throws when the value is not one of the field's values", () => {
		expect(() =>
			applyValue({ content: "---\napproval: approved\n---\n", kind: "intent-spec", field: "approval", value: "completed" }),
		).toThrow(/not a value/);
	});
});
