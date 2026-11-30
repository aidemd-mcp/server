import { describe, it, expect } from "vitest";
import type { MovePlan, MoveRefusal, MoveResult } from "../types/index.js";
import formatResult from "./index.js";

const CODE = "a".repeat(64);

function makePlan(overrides: Partial<MovePlan> = {}): MovePlan {
	return {
		root: "/p",
		from: "plans/mod",
		to: "plans/new/moved",
		fromAbs: "/p/plans/mod",
		toAbs: "/p/plans/new/moved",
		caseOnly: false,
		newFolders: ["plans/new"],
		entries: [
			{ rel: ".aide", abs: "/p/plans/mod/.aide", kind: "file" },
			{ rel: "child", abs: "/p/plans/mod/child", kind: "folder" },
		],
		specs: [],
		changes: [
			{
				file: "plans/mod/.aide",
				resets: [
					{ field: "approval", from: "approved", to: "proposed" },
					{ field: "alignment", from: "aligned", to: "unreviewed" },
				],
				scope: { from: "plans/mod", to: "plans/new/moved" },
			},
		],
		edits: [],
		keptScopes: [{ file: "plans/mod/child/.aide", scope: "src/other" }],
		session: { state: "read", lines: [{ line: 3, excerpt: "Working on plans/mod today." }] },
		code: CODE,
		...overrides,
	};
}

describe("formatResult: preview", () => {
	const { text, isError } = formatResult({ kind: "preview", plan: makePlan() });

	it("is not an error and says nothing was moved", () => {
		expect(isError).toBe(false);
		expect(text.split("\n")[0]).toBe("Preview: nothing was moved.");
		expect(text).toContain("Move plans/mod → plans/new/moved");
	});

	it("lists the folders to create, every entry, each change, kept scopes and session lines", () => {
		expect(text).toContain("Folders to be created:\n  plans/new");
		expect(text).toContain("  plans/mod/.aide");
		expect(text).toContain("  plans/mod/child/");
		expect(text).toContain(
			"plans/mod/.aide: approval approved → proposed, alignment aligned → unreviewed, scope plans/mod → plans/new/moved",
		);
		expect(text).toContain("Scopes left as they are:\n  plans/mod/child/.aide: src/other");
		expect(text).toContain("Session record lines naming the old path (not edited):\n  line 3: Working on plans/mod today.");
	});

	it("ends with the confirm instruction holding the code", () => {
		expect(text.split("\n").at(-1)).toBe(`To carry it out, call again with the same from and to and confirm: ${CODE}`);
	});

	it("omits the sections that are empty and says an unreadable record cannot be read", () => {
		const plain = formatResult({
			kind: "preview",
			plan: makePlan({ newFolders: [], changes: [], keptScopes: [], session: { state: "absent" } }),
		}).text;
		expect(plain).not.toContain("Folders to be created");
		expect(plain).not.toContain("Changes:");
		expect(plain).not.toContain("Scopes left");
		expect(plain).not.toContain("Session record");

		const unreadable = formatResult({ kind: "preview", plan: makePlan({ session: { state: "unreadable" } }) }).text;
		expect(unreadable).toContain("The session record cannot be read");
	});
});

describe("formatResult: moved", () => {
	it("reports the files under their new paths, without a confirm code", () => {
		const { text, isError } = formatResult({ kind: "moved", plan: makePlan(), stagingLeft: null });
		expect(isError).toBe(false);
		expect(text.split("\n")[0]).toBe("Moved plans/mod → plans/new/moved");
		expect(text).toContain("  plans/new/moved/.aide");
		expect(text).toContain("plans/new/moved/.aide: approval approved → proposed");
		expect(text).toContain("  plans/new/moved/child/.aide: src/other");
		expect(text).not.toContain(CODE);
	});

	it("names a staging folder that was left", () => {
		const { text, isError } = formatResult({ kind: "moved", plan: makePlan(), stagingLeft: "plans/.mod.aide-move-ab12cd34" });
		expect(isError).toBe(false);
		expect(text).toContain("plans/.mod.aide-move-ab12cd34");
	});
});

describe("formatResult: refused", () => {
	const REFUSALS: [MoveRefusal, string][] = [
		[{ kind: "source", folder: "missing" }, "The folder does not exist."],
		[{ kind: "source", folder: "hidden-or-build" }, "hidden or build folder"],
		[{ kind: "source", folder: "unreadable" }, "The folder cannot be looked up."],
		[{ kind: "no-spec" }, "holds no intent spec of its own"],
		[{ kind: "cannot-correct", file: "plans/mod/.aide", detail: "no frontmatter" }, "plans/mod/.aide cannot be corrected"],
		[{ kind: "destination-outside" }, "outside the project"],
		[{ kind: "destination-exists" }, "already exists"],
		[{ kind: "destination-inside" }, "inside it"],
		[{ kind: "destination-same" }, "folder's own place"],
		[{ kind: "destination-reserved" }, "hidden, build or AIDE folder"],
		[{ kind: "destination-name" }, "Windows cannot hold"],
		[{ kind: "destination-unreadable" }, "The destination cannot be looked up."],
		[{ kind: "destination-under-file" }, "A file stands"],
		[{ kind: "no-spec-above" }, "No intent spec lies above"],
		[{ kind: "stale-confirm" }, "Preview it again"],
	];

	it.each(REFUSALS)("says %j and is an error", (refusal, wording) => {
		const { text, isError } = formatResult({ kind: "refused", from: "plans/mod", to: "plans/x", refusal });
		expect(isError).toBe(true);
		expect(text.split("\n")[0]).toBe("Move of plans/mod to plans/x was refused. Nothing was moved.");
		expect(text).toContain(wording);
		expect(text).not.toMatch(/[0-9a-f]{64}/);
	});

	it("names every blocker, with the closing hint for a plan", () => {
		const { text } = formatResult({
			kind: "refused",
			from: "plans/mod",
			to: "plans/x",
			refusal: {
				kind: "blocked",
				blockers: [
					{ path: "plans/mod/index.ts", why: "not-a-spec" },
					{ path: "plans/mod/a/plan.aide", why: "plan" },
					{ path: "plans/mod/b/.aide", why: "approval-unreadable" },
				],
			},
		});
		expect(text).toContain("plans/mod/index.ts is not an intent spec");
		expect(text).toContain("plans/mod/a/plan.aide is a plan");
		expect(text).toContain("the approval of plans/mod/b/.aide cannot be read");
		expect(text).toContain("aide_cleanup");
	});
});

describe("formatResult: failed", () => {
	const failed = (leftovers: string[]): MoveResult => ({
		kind: "failed",
		from: "plans/mod",
		to: "plans/x",
		error: "EPERM: locked",
		leftovers,
	});

	it("says the project is as it was when nothing is left", () => {
		const { text, isError } = formatResult(failed([]));
		expect(isError).toBe(true);
		expect(text).toBe("The move failed: EPERM: locked\nThe project is as it was.");
	});

	it("lists what could not be put back", () => {
		const { text, isError } = formatResult(failed(["plans/x is still there"]));
		expect(isError).toBe(true);
		expect(text).toBe("The move failed: EPERM: locked\nNot everything could be put back:\nplans/x is still there");
	});
});
