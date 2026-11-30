import { describe, it, expect } from "vitest";
import type { DiscardRefusal, DiscardResult, Listing } from "../types/index.js";
import formatResult from "./index.js";

const CODE = "a".repeat(64);

const listing: Listing = {
	folder: "plans/mod",
	abs: "/p/plans/mod",
	code: CODE,
	entries: [
		{ rel: ".aide", abs: "/p/plans/mod/.aide", kind: "file" },
		{ rel: "a", abs: "/p/plans/mod/a", kind: "folder" },
		{ rel: "a/.aide", abs: "/p/plans/mod/a/.aide", kind: "file" },
		{ rel: "empty", abs: "/p/plans/mod/empty", kind: "folder" },
	],
};

describe("formatResult", () => {
	it("lists every entry with its project path and the confirm step, and is not an error", () => {
		expect(formatResult({ kind: "listed", listing })).toEqual({
			text: [
				"Nothing was removed. aide_discard would remove plans/mod and these intent specs:",
				"plans/mod/.aide",
				"plans/mod/a",
				"plans/mod/a/.aide",
				"plans/mod/empty",
				`To remove exactly this list, call again with the same path and confirm: ${CODE}`,
			].join("\n"),
			isError: false,
		});
	});

	it("reports a removal one line per entry in removal order, the folder last, and is not an error", () => {
		expect(formatResult({ kind: "removed", listing, workLeft: null })).toEqual({
			text: [
				"Removed plans/mod/.aide",
				"Removed plans/mod/a/.aide",
				"Removed plans/mod/empty",
				"Removed plans/mod/a",
				"Removed plans/mod",
			].join("\n"),
			isError: false,
		});
	});

	it("adds one line to a removal whose working folder could not be removed, and it is still not an error", () => {
		const result = formatResult({ kind: "removed", listing, workLeft: "plans/.mod.aide-discard-ab12cd34" });

		expect(result.isError).toBe(false);
		expect(result.text.split(String.fromCharCode(10)).at(-1)).toBe(
			"The working folder plans/.mod.aide-discard-ab12cd34 could not be removed. It holds only copies of what was removed, or files others put there, or was changed by something else during the call.",
		);
	});

	it("says a blocked refusal's blockers in describeBlockers' words, with no confirm code", () => {
		const result = formatResult({
			kind: "refused",
			path: "plans/mod",
			refusal: {
				kind: "blocked",
				blockers: [
					{ path: "plans/mod/README.md", why: "not-a-spec" },
					{ path: "plans/mod/.aide", why: "approved" },
				],
			},
		});
		expect(result).toEqual({
			text: [
				"Discard of plans/mod was refused. Nothing was removed.",
				"plans/mod/README.md is not an intent spec",
				"plans/mod/.aide is approved",
			].join("\n"),
			isError: true,
		});
		expect(result.text).not.toMatch(/[0-9a-f]{64}/);
	});

	it("ends a refusal that names a plan with the line that says how to clear it", () => {
		const { text, isError } = formatResult({
			kind: "refused",
			path: "plans/mod",
			refusal: { kind: "blocked", blockers: [{ path: "plans/mod/plan.aide", why: "plan" }] },
		});
		const lines = text.split("\n");
		expect(isError).toBe(true);
		expect(lines[1]).toBe("plans/mod/plan.aide is a plan");
		expect(lines[lines.length - 1]).toContain("aide_cleanup");
		expect(lines[lines.length - 1]).toContain("abandoned");
	});

	it("says a folder with no spec of its own is not a planned module", () => {
		expect(formatResult({ kind: "refused", path: "plans/mod", refusal: { kind: "no-spec" } })).toEqual({
			text: [
				"Discard of plans/mod was refused. Nothing was removed.",
				"plans/mod holds no intent spec of its own, so it is not a planned module",
			].join("\n"),
			isError: true,
		});
	});

	it("tells a stale confirm to list again", () => {
		const { text, isError } = formatResult({ kind: "refused", path: "plans/mod", refusal: { kind: "stale-confirm" } });
		expect(isError).toBe(true);
		expect(text).toContain("Discard of plans/mod was refused. Nothing was removed.");
		expect(text).toContain("not what was listed");
		expect(text).toContain("not from a listing");
		expect(text).toContain("List it again");
	});

	it.each<[Extract<DiscardRefusal, { kind: "folder" }>["why"], string]>([
		["outside", "is outside the project"],
		["missing", "does not exist"],
		["unreadable", "cannot be looked up"],
		["not-a-folder", "is not a folder"],
		["link", "is a link"],
		["project-root", "is the project root"],
		["aide-folder", "is AIDE's own folder"],
		["hidden-or-build", "is a hidden or build folder"],
	])("names why a %s path is not a module folder", (why, wording) => {
		const { text, isError } = formatResult({ kind: "refused", path: "x", refusal: { kind: "folder", why } });
		expect(isError).toBe(true);
		expect(text).toBe(`Discard of x was refused. Nothing was removed.\nx ${wording}, so it is not a planned module`);
	});

	it("reports a failure with the project as it was when nothing is left over", () => {
		const result: DiscardResult = { kind: "failed", path: "plans/mod", error: "EBUSY: busy", leftovers: [] };
		expect(formatResult(result)).toEqual({
			text: "Discard of plans/mod failed: EBUSY: busy\nThe project is as it was.",
			isError: true,
		});
	});

	it("reports a failure with each leftover", () => {
		const result: DiscardResult = {
			kind: "failed",
			path: "plans/mod",
			error: "EBUSY: busy",
			leftovers: ["plans/.mod.aide-discard-ab12cd34 could not be renamed back", "plans/mod/.aide could not be written"],
		};
		expect(formatResult(result)).toEqual({
			text: [
				"Discard of plans/mod failed: EBUSY: busy",
				"plans/.mod.aide-discard-ab12cd34 could not be renamed back",
				"plans/mod/.aide could not be written",
			].join("\n"),
			isError: true,
		});
	});
});
