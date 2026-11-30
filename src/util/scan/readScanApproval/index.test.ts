import { describe, it, expect } from "vitest";
import readScanApproval from "./index.js";

describe("readScanApproval", () => {
	it.each(["plan", "todo", "brief", "session", "config", "research", "not-aide"] as const)("carries no approval for a %s", (kind) => {
		expect(readScanApproval({ content: "---\napproval: approved\n---\n", kind, cut: false })).toBeUndefined();
	});

	it.each([
		["proposed", "---\nscope: src\napproval: proposed\n---\n", "proposed"],
		["approved", "---\nscope: src\napproval: approved\n---\n", "approved"],
		["none", "---\nscope: src\n---\n", "approved"],
		["no frontmatter", "Just prose\n", "approved"],
		["invalid", "---\napproval: maybe\n---\n", "unreadable"],
		["status: proposed", "---\nstatus: proposed\n---\n", "approved"],
	])("whole content, %s", (_label, content, expected) => {
		expect(readScanApproval({ content, kind: "intent-spec", cut: false })).toBe(expected);
	});

	describe("cut head", () => {
		it("judges the complete approval lines of the head", () => {
			const head = "---\nscope: src\napproval: proposed\ndescription: xxxxxxxx";
			expect(readScanApproval({ content: head, kind: "intent-spec", cut: true })).toBe("proposed");
		});

		it("ignores an approval line the cut broke off", () => {
			expect(readScanApproval({ content: "---\nscope: src\napproval: prop", kind: "intent-spec", cut: true })).toBeUndefined();
		});

		it("is undefined when the head holds no approval line", () => {
			expect(readScanApproval({ content: "---\nscope: src\ndescription: long", kind: "intent-spec", cut: true })).toBeUndefined();
		});

		it("reads an invalid complete line as unreadable", () => {
			expect(readScanApproval({ content: "---\napproval: nope\nscope: s", kind: "intent-spec", cut: true })).toBe("unreadable");
		});

		it("ignores an indented approval line", () => {
			expect(readScanApproval({ content: "---\nnested:\n  approval: proposed\nscope: s", kind: "intent-spec", cut: true })).toBeUndefined();
		});

		it("handles CRLF", () => {
			expect(readScanApproval({ content: "---\r\napproval: proposed\r\nscope: s", kind: "intent-spec", cut: true })).toBe("proposed");
		});
	});

	describe("whole content that never closes its block", () => {
		it.each([
			["approval: proposed", "---\nscope: a\napproval: proposed\n"],
			["approval: approved", "---\nscope: a\napproval: approved\n"],
			["no approval line", "---\nscope: a\n"],
		])("reads unreadable with %s", (_label, content) => {
			expect(readScanApproval({ content, kind: "intent-spec", cut: false })).toBe("unreadable");
		});
	});

	describe("cut head with a closed block or no block", () => {
		it("reads a closed block with broken YAML as unreadable", () => {
			expect(readScanApproval({ content: "---\nscope: [unclosed\napproval: proposed\n---\nbody", kind: "intent-spec", cut: true })).toBe("unreadable");
		});

		it("reads a closed block with duplicate approval keys as unreadable", () => {
			expect(readScanApproval({ content: "---\napproval: proposed\napproval: approved\n---\nbody", kind: "intent-spec", cut: true })).toBe("unreadable");
		});

		it("reads a closed block that records none as approved", () => {
			expect(readScanApproval({ content: "---\nscope: a\n---\nbody", kind: "intent-spec", cut: true })).toBe("approved");
		});

		it("reads prose without a block as approved", () => {
			expect(readScanApproval({ content: "Plain prose that goes on and on", kind: "intent-spec", cut: true })).toBe("approved");
		});

		it.each([
			["whitespace only", "   \n\t "],
			["whitespace and one dash", "  \n-"],
			["whitespace and two dashes", "  \n--"],
		])("is undefined for a head that cannot show whether a block opens: %s", (_label, content) => {
			expect(readScanApproval({ content, kind: "intent-spec", cut: true })).toBeUndefined();
		});
	});
});
