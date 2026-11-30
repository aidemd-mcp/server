import { describe, it, expect } from "vitest";
import type { AideFile, SpecApproval } from "@/types/index.js";
import judgeCodelessSpec from "./index.js";

function makeSpec(name: ".aide" | "intent.aide", approval?: SpecApproval): AideFile {
	return {
		path: `/proj/src/x/${name}`,
		relativePath: `src/x/${name}`,
		type: "intent",
		summary: "",
		...(approval ? { approval } : {}),
	};
}

const ORPHANED_MESSAGE =
	"Spec has nothing to govern: this folder and its subfolders hold no code (only AIDE files, Markdown and dot-files).";
const APPROVED_MESSAGE =
	"Approved with no code yet: this folder and its subfolders hold no code (only AIDE files, Markdown and dot-files).";

describe("judgeCodelessSpec", () => {
	it("reports nothing for a proposed spec", () => {
		expect(judgeCodelessSpec({ specs: [makeSpec(".aide", "proposed")], path: "src/x" })).toBeNull();
	});

	it("reports approved-without-code for an approved spec", () => {
		expect(judgeCodelessSpec({ specs: [makeSpec(".aide", "approved")], path: "src/x" })).toEqual({
			kind: "approved-without-code",
			path: "src/x",
			message: APPROVED_MESSAGE,
		});
	});

	it("treats a spec with no known approval as approved", () => {
		const warning = judgeCodelessSpec({ specs: [makeSpec(".aide")], path: "src/x" });
		expect(warning?.kind).toBe("approved-without-code");
	});

	it("reports orphaned-spec for an unreadable approval", () => {
		expect(judgeCodelessSpec({ specs: [makeSpec(".aide", "unreadable")], path: "src/x" })).toEqual({
			kind: "orphaned-spec",
			path: "src/x",
			message: ORPHANED_MESSAGE,
		});
	});

	it.each<[string, SpecApproval, SpecApproval, string | null]>([
		["proposed and approved", "proposed", "approved", null],
		["approved and proposed", "approved", "proposed", null],
		["proposed and unreadable", "proposed", "unreadable", null],
		["approved and unreadable", "approved", "unreadable", "orphaned-spec"],
		["unreadable and approved", "unreadable", "approved", "orphaned-spec"],
		["approved and approved", "approved", "approved", "approved-without-code"],
	])("judges both spec names present: %s", (_label, first, second, expectedKind) => {
		const warning = judgeCodelessSpec({
			specs: [makeSpec(".aide", first), makeSpec("intent.aide", second)],
			path: "src/x",
		});
		expect(warning?.kind ?? null).toBe(expectedKind);
	});
});
