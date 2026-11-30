import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { mkdtemp, mkdir, writeFile, readFile, readdir, readlink, realpath, rm, symlink } from "node:fs/promises";
import { join } from "node:path";
import { tmpdir } from "node:os";

vi.mock("@/util/digestSubtree/index.js", async (importOriginal) => {
	const actual = await importOriginal<typeof import("@/util/digestSubtree/index.js")>();
	return { default: vi.fn(actual.default) };
});

import digestSubtree from "@/util/digestSubtree/index.js";
import list from "./index.js";

const { default: realDigest } = await vi.importActual<typeof import("@/util/digestSubtree/index.js")>(
	"@/util/digestSubtree/index.js",
);

let root: string;

const PROPOSED = "---\napproval: proposed\n---\n\nbody\n";

beforeEach(async () => {
	vi.mocked(digestSubtree).mockImplementation(realDigest);
	root = await realpath(await mkdtemp(join(tmpdir(), "aide-discard-list-")));
});

afterEach(async () => {
	await rm(root, { recursive: true, force: true });
});

async function put(rel: string, content = PROPOSED): Promise<void> {
	const abs = join(root, rel);
	await mkdir(join(abs, ".."), { recursive: true });
	await writeFile(abs, content);
}

/** Every path under the root with its bytes (folders as null), so a call can be proved to change nothing. */
async function snapshot(): Promise<Map<string, string | null>> {
	const seen = new Map<string, string | null>();
	async function walk(dir: string, prefix: string): Promise<void> {
		for (const dirent of await readdir(dir, { withFileTypes: true })) {
			const rel = prefix === "" ? dirent.name : `${prefix}/${dirent.name}`;
			if (dirent.isSymbolicLink()) seen.set(rel, `link:${await readlink(join(dir, dirent.name))}`);
			else if (dirent.isDirectory()) {
				seen.set(rel, null);
				await walk(join(dir, dirent.name), rel);
			} else seen.set(rel, (await readFile(join(dir, dirent.name))).toString("base64"));
		}
	}
	await walk(root, "");
	return seen;
}

describe("list", () => {
	it("lists a parent with two proposed child specs and an empty child folder, every one", async () => {
		await put("plans/mod/.aide");
		await put("plans/mod/a/.aide");
		await put("plans/mod/b/intent.aide");
		await mkdir(join(root, "plans/mod/empty"));
		const result = await list({ root, path: "plans/mod" });
		if (result.kind !== "ready") throw new Error("expected ready");
		expect(result.listing.folder).toBe("plans/mod");
		expect(result.listing.abs).toBe(join(root, "plans", "mod"));
		expect(result.listing.entries.map((entry) => `${entry.kind}:${entry.rel}`)).toEqual([
			"file:.aide",
			"folder:a",
			"file:a/.aide",
			"folder:b",
			"file:b/intent.aide",
			"folder:empty",
		]);
	});

	it("gives a code that is the digest of the folder, its entries and bytes, and that a change moves", async () => {
		await put("plans/mod/.aide");
		const first = await list({ root, path: "plans/mod" });
		if (first.kind !== "ready") throw new Error("expected ready");
		expect(first.listing.code).toMatch(/^[0-9a-f]{64}$/);
		expect(first.listing.code).toBe(
			await realDigest({ subject: ["discard", "plans/mod"], entries: first.listing.entries }),
		);
		await put("plans/mod/.aide", `${PROPOSED}more\n`);
		const second = await list({ root, path: "plans/mod" });
		if (second.kind !== "ready") throw new Error("expected ready");
		expect(second.listing.code).not.toBe(first.listing.code);
	});

	it("lists a folder holding only its own spec", async () => {
		await put("mod/.aide");
		expect((await list({ root, path: "mod" })).kind).toBe("ready");
	});

	it("refuses a folder with proposed children and no spec of its own as no-spec", async () => {
		await put("plans/mod/a/.aide");
		await put("plans/mod/b/.aide");
		expect(await list({ root, path: "plans/mod" })).toEqual({ kind: "refused", refusal: { kind: "no-spec" } });
	});

	it("refuses a folder holding nothing as no-spec", async () => {
		await mkdir(join(root, "mod"));
		expect(await list({ root, path: "mod" })).toEqual({ kind: "refused", refusal: { kind: "no-spec" } });
	});

	it("names every blocker at different depths, project-relative, in listing order", async () => {
		await put("plans/mod/.aide");
		await put("plans/mod/a/.aide", "---\napproval: approved\n---\n");
		await put("plans/mod/a/b/main.py", "x");
		await put("plans/mod/a/b/plan.aide");
		await put("plans/mod/c/.aide", "---\nalignment: unreviewed\n---\n");
		await put("plans/mod/d/.aide", "---\napproval: maybe\n---\n");
		await put("plans/mod/.hid/.aide");
		expect(await list({ root, path: "plans/mod" })).toEqual({
			kind: "refused",
			refusal: {
				kind: "blocked",
				blockers: [
					{ path: "plans/mod/.hid", why: "hidden-folder" },
					{ path: "plans/mod/a/.aide", why: "approved" },
					{ path: "plans/mod/a/b/main.py", why: "not-a-spec" },
					{ path: "plans/mod/a/b/plan.aide", why: "plan" },
					{ path: "plans/mod/c/.aide", why: "no-approval" },
					{ path: "plans/mod/d/.aide", why: "approval-unreadable" },
				],
			},
		});
	});

	it("refuses with the folder itself when a file cannot be read for the digest after it was judged", async () => {
		await put("mod/.aide");
		vi.mocked(digestSubtree).mockRejectedValueOnce(new Error("denied"));
		expect(await list({ root, path: "mod" })).toEqual({
			kind: "refused",
			refusal: { kind: "blocked", blockers: [{ path: "mod", why: "unreadable" }] },
		});
	});

	describe("folders that are not a planned module", () => {
		beforeEach(async () => {
			await put("plans/mod/.aide");
			await put(".aide/docs/index.md", "docs\n");
			await put("src/other/.aide");
		});

		it.each([
			["the project root as .", ".", ["project-root"]],
			["an empty path as the root", "", ["project-root"]],
			[".aide", ".aide", ["aide-folder"]],
			[".AIDE", ".AIDE", ["aide-folder", "missing"]],
			["src/../.aide", "src/../.aide", ["aide-folder"]],
			[".aide/docs", ".aide/docs", ["aide-folder"]],
			["a missing folder", "plans/nothing", ["missing"]],
			["a file", "plans/mod/.aide", ["not-a-folder"]],
			["outside the project", "..", ["outside"]],
			["a missing folder outside the project", "../elsewhere", ["missing"]],
		])("refuses %s without removing or writing anything", async (_label, path, kinds) => {
			const before = await snapshot();
			const result = await list({ root, path });
			expect(result.kind).toBe("refused");
			if (result.kind !== "refused") return;
			expect(result.refusal.kind).toBe("folder");
			if (result.refusal.kind !== "folder") return;
			expect(kinds).toContain(result.refusal.why);
			expect(await snapshot()).toEqual(before);
		});

		it("refuses an absolute path to the project root", async () => {
			expect(await list({ root, path: root })).toEqual({
				kind: "refused",
				refusal: { kind: "folder", why: "project-root" },
			});
		});

		it("refuses a link to a planned folder", async () => {
			await symlink(join(root, "plans", "mod"), join(root, "plans", "linked"), "junction");
			expect(await list({ root, path: "plans/linked" })).toEqual({
				kind: "refused",
				refusal: { kind: "folder", why: "link" },
			});
		});

		it("refuses a hidden or build folder", async () => {
			await put("plans/.hidden/.aide");
			await put("plans/dist/.aide");
			expect(await list({ root, path: "plans/.hidden" })).toEqual({
				kind: "refused",
				refusal: { kind: "folder", why: "hidden-or-build" },
			});
			expect(await list({ root, path: "plans/dist" })).toEqual({
				kind: "refused",
				refusal: { kind: "folder", why: "hidden-or-build" },
			});
		});
	});

	it("leaves every byte of the tree as it was, ready or refused", async () => {
		await put("plans/mod/.aide");
		await put("plans/mod/a/.aide", "---\napproval: approved\n---\n");
		await put("plans/other/.aide");
		const before = await snapshot();
		await list({ root, path: "plans/mod" });
		await list({ root, path: "plans/other" });
		expect(await snapshot()).toEqual(before);
	});
});
