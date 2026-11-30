import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { mkdir, mkdtemp, readFile, readdir, realpath, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { tmpdir } from "node:os";
import prepare from "./index.js";

const PROPOSED = "---\napproval: proposed\n---\n\nbody\n";

let root: string;

beforeEach(async () => {
	root = await realpath(await mkdtemp(join(tmpdir(), "aide-move-prepare-")));
});

afterEach(async () => {
	await rm(root, { recursive: true, force: true });
});

async function put(rel: string, content: string): Promise<void> {
	const abs = join(root, rel);
	await mkdir(join(abs, ".."), { recursive: true });
	await writeFile(abs, content);
}

/** Every path under the root with its bytes (folders as null). */
async function snapshot(): Promise<Map<string, string | null>> {
	const seen = new Map<string, string | null>();
	async function walk(dir: string, prefix: string): Promise<void> {
		for (const dirent of await readdir(dir, { withFileTypes: true })) {
			const rel = prefix === "" ? dirent.name : `${prefix}/${dirent.name}`;
			if (dirent.isDirectory()) {
				seen.set(rel, null);
				await walk(join(dir, dirent.name), rel);
			} else seen.set(rel, (await readFile(join(dir, dirent.name))).toString("base64"));
		}
	}
	await walk(root, "");
	return seen;
}

async function ready(from: string, to: string) {
	const result = await prepare({ root, from, to });
	if (result.kind !== "ready") throw new Error(`expected ready, got ${JSON.stringify(result.refusal)}`);
	return result.plan;
}

describe("prepare: a plan for a move", () => {
	it("lists every entry, reset and scope of a parent with children of every approval and an empty folder", async () => {
		await put("plans/.aide", PROPOSED);
		await put("plans/mod/.aide", "---\nscope: plans/mod\nalignment: aligned\napproval: approved\n---\n");
		await put("plans/mod/a/.aide", "---\nscope: plans/mod/a\napproval: proposed\n---\n");
		await put("plans/mod/b/.aide", "---\nscope: docs\nalignment: unreviewed\n---\n");
		await mkdir(join(root, "plans", "mod", "c"));

		const plan = await ready("plans/mod", "plans/renamed");

		expect(plan.from).toBe("plans/mod");
		expect(plan.to).toBe("plans/renamed");
		expect(plan.caseOnly).toBe(false);
		expect(plan.newFolders).toEqual([]);
		expect(plan.entries.map((entry) => entry.rel)).toEqual([".aide", "a", "a/.aide", "b", "b/.aide", "c"]);
		expect(plan.specs.map((spec) => spec.rel)).toEqual([".aide", "a/.aide", "b/.aide"]);
		expect(plan.changes).toEqual([
			{
				file: "plans/mod/.aide",
				resets: [
					{ field: "alignment", from: "aligned", to: "unreviewed" },
					{ field: "approval", from: "approved", to: "proposed" },
				],
				scope: { from: "plans/mod", to: "plans/renamed" },
			},
			{
				file: "plans/mod/a/.aide",
				resets: [{ field: "alignment", from: "not set", to: "unreviewed" }],
				scope: { from: "plans/mod/a", to: "plans/renamed/a" },
			},
			{
				file: "plans/mod/b/.aide",
				resets: [{ field: "approval", from: "not set", to: "proposed" }],
				scope: null,
			},
		]);
		expect(plan.edits.map((edit) => edit.rel)).toEqual([".aide", "a/.aide", "b/.aide"]);
		expect(plan.keptScopes).toEqual([{ file: "plans/mod/b/.aide", scope: "docs" }]);
		expect(plan.session).toEqual({ state: "absent" });
	});

	it("reports the folders to create and the session lines naming the old path", async () => {
		await put(".aide/intent.aide", PROPOSED);
		await put("old/mod/.aide", PROPOSED);
		await put(".aide/session.aide", "intro\nWorking on old/mod now\n");

		const plan = await ready("old/mod", "x/y/mod");

		expect(plan.newFolders).toEqual(["x", "x/y"]);
		expect(plan.session).toEqual({ state: "read", lines: [{ line: 2, excerpt: "Working on old/mod now" }] });
	});

	it("accepts only the root spec above the destination", async () => {
		await put(".aide/intent.aide", PROPOSED);
		await put("mod/.aide", PROPOSED);
		const plan = await ready("mod", "elsewhere/mod");
		expect(plan.to).toBe("elsewhere/mod");
	});

	it("accepts a spec above the destination that is not the root's", async () => {
		await put("group/.aide", PROPOSED);
		await put("mod/.aide", PROPOSED);
		expect((await prepare({ root, from: "mod", to: "group/mod" })).kind).toBe("ready");
	});

	it("refuses when no spec lies above the destination", async () => {
		await put("mod/.aide", PROPOSED);
		expect(await prepare({ root, from: "mod", to: "other/mod" })).toEqual({
			kind: "refused",
			refusal: { kind: "no-spec-above" },
		});
	});

	it("does not count the moved folder's own spec as one above the destination", async () => {
		await put("a/mod/.aide", PROPOSED);
		expect(await prepare({ root, from: "a/mod", to: "b/mod" })).toEqual({
			kind: "refused",
			refusal: { kind: "no-spec-above" },
		});
	});

	it("refuses a folder with specs in child folders and none of its own", async () => {
		await put(".aide/intent.aide", PROPOSED);
		await put("grouping/child/.aide", PROPOSED);
		expect(await prepare({ root, from: "grouping", to: "renamed" })).toEqual({ kind: "refused", refusal: { kind: "no-spec" } });
	});

	it.each([
		["a missing source", "missing", "dest", { kind: "source", folder: "missing" }],
		["a source that is the project root", ".", "dest", { kind: "source", folder: "project-root" }],
		["a destination that exists", "mod", "other", { kind: "destination-exists" }],
		["a destination outside the project", "mod", "../out", { kind: "destination-outside" }],
		["a destination inside the source", "mod", "mod/inner", { kind: "destination-inside" }],
		["the source as its own destination", "mod", "mod", { kind: "destination-same" }],
		["a hidden destination", "mod", ".hidden/mod", { kind: "destination-reserved" }],
		["a destination Windows cannot hold", "mod", "a?b", { kind: "destination-name" }],
		["a Windows device name", "mod", "src/CON", { kind: "destination-name" }],
		["a destination under a file", "mod", "file.txt/mod", { kind: "destination-under-file" }],
	])("surfaces the refusal for %s", async (_label, from, to, refusal) => {
		await put(".aide/intent.aide", PROPOSED);
		await put("mod/.aide", PROPOSED);
		await put("other/.aide", PROPOSED);
		await put("file.txt", "x");
		expect(await prepare({ root, from, to })).toEqual({ kind: "refused", refusal });
	});

	it("refuses a spec whose scope cannot be corrected, naming it", async () => {
		await put(".aide/intent.aide", PROPOSED);
		await put("mod/.aide", PROPOSED);
		await put("mod/child/.aide", "---\nscope: >-\n  mod/child\napproval: proposed\n---\n");
		expect(await prepare({ root, from: "mod", to: "renamed" })).toMatchObject({
			kind: "refused",
			refusal: { kind: "cannot-correct", file: "mod/child/.aide" },
		});
	});

	it("leaves every byte of the project as it was, for a plan and for a refusal", async () => {
		await put(".aide/intent.aide", PROPOSED);
		await put(".aide/session.aide", "mod\n");
		await put("mod/.aide", "---\nscope: mod\napproval: approved\n---\n");
		const before = await snapshot();
		await prepare({ root, from: "mod", to: "new/mod" });
		await prepare({ root, from: "mod", to: "mod/inner" });
		await prepare({ root, from: "missing", to: "x" });
		expect(await snapshot()).toEqual(before);
	});

	describe("the code", () => {
		beforeEach(async () => {
			await put(".aide/intent.aide", PROPOSED);
			await put("mod/.aide", PROPOSED);
			await put("mod/child/.aide", PROPOSED);
		});

		it("is equal for two calls on one state", async () => {
			expect((await ready("mod", "renamed")).code).toBe((await ready("mod", "renamed")).code);
		});

		it("is a hex digest", async () => {
			expect((await ready("mod", "renamed")).code).toMatch(/^[0-9a-f]{64}$/);
		});

		it.each([
			["a changed spec", () => put("mod/child/.aide", "---\napproval: approved\n---\n")],
			["an added spec", () => put("mod/second/.aide", PROPOSED)],
			["an added folder", () => mkdir(join(root, "mod", "empty"))],
		])("differs after %s inside the folder", async (_label, change) => {
			const first = (await ready("mod", "renamed")).code;
			await change();
			const second = await prepare({ root, from: "mod", to: "renamed" });
			expect(second.kind === "ready" ? second.plan.code : null).not.toBe(first);
		});

		it("differs for another destination", async () => {
			expect((await ready("mod", "renamed")).code).not.toBe((await ready("mod", "other-name")).code);
		});
	});
});
