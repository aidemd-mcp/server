import { describe, it, expect, beforeAll, afterAll, beforeEach, afterEach, vi } from "vitest";
import * as sfs from "node:fs";
import { dirname, join } from "node:path";
import { tmpdir } from "node:os";
import type { Blocker } from "@/util/specFolder/types/index.js";

/**
 * What the wrapped filesystem should pretend, reset around every test: files whose read
 * fails, folders whose listing fails, and names a folder's listing gains as links where
 * the platform would not let the test make a real one.
 */
const faked = {
	readFileFails: new Set<string>(),
	readdirFails: new Set<string>(),
	linkNames: new Map<string, string[]>(),
};

vi.mock("node:fs/promises", async (importOriginal) => {
	const actual = await importOriginal<typeof import("node:fs/promises")>();
	const denied = () => Object.assign(new Error("denied"), { code: "EACCES" });
	return {
		...actual,
		readFile: vi.fn(async (path: string, ...rest: never[]) => {
			if (faked.readFileFails.has(String(path))) throw denied();
			return (actual.readFile as (...args: unknown[]) => unknown)(path, ...rest);
		}),
		rename: vi.fn(actual.rename),
		unlink: vi.fn(actual.unlink),
		rmdir: vi.fn(actual.rmdir),
		mkdir: vi.fn(actual.mkdir),
		writeFile: vi.fn(actual.writeFile),
		readdir: vi.fn(async (path: string, ...rest: never[]) => {
			if (faked.readdirFails.has(String(path))) throw denied();
			const found = (await (actual.readdir as (...args: unknown[]) => Promise<unknown[]>)(path, ...rest)) as {
				name: string;
			}[];
			const links = faked.linkNames.get(String(path)) ?? [];
			const fakeLinks = links.map((name) => ({
				name,
				isSymbolicLink: () => true,
				isDirectory: () => false,
				isFile: () => false,
			}));
			return [...found, ...fakeLinks];
		}),
	};
});

import * as mocked from "node:fs/promises";

const { default: list } = await import("./list/index.js");
const { default: discard } = await import("./index.js");
const { default: formatResult } = await import("./formatResult/index.js");

vi.setConfig({ testTimeout: 30_000, hookTimeout: 30_000 });

const PROPOSED = "---\napproval: proposed\n---\n\nbody\n";

/** The module folder's project path and the three depths a row is placed at: the folder itself, a child, a great-grandchild. */
const MODULE = "plans/mod";
const DEPTHS = [
	["in the folder itself", ""],
	["in a child", "a"],
	["in a great-grandchild", "a/b/c"],
] as const;

type Snapshot = Map<string, string | null>;

/** One clean tree shared by the tests of a describe block: where it is, its whole snapshot while clean, and the confirm code of its listing. */
type Tree = { root: string; clean: Snapshot; code: string };

function put(root: string, rel: string, content: string | Buffer = ""): void {
	const abs = join(root, rel);
	sfs.mkdirSync(dirname(abs), { recursive: true });
	sfs.writeFileSync(abs, content);
}

/**
 * Every path under the root with its bytes (folders as null, links as their target),
 * read from disk with the real synchronous filesystem: never through the mocks or a cache.
 */
function snapshot(root: string): Snapshot {
	const seen: Snapshot = new Map();
	function walk(dir: string, prefix: string): void {
		for (const dirent of sfs.readdirSync(dir, { withFileTypes: true })) {
			const rel = prefix === "" ? dirent.name : `${prefix}/${dirent.name}`;
			const abs = join(dir, dirent.name);
			if (dirent.isSymbolicLink()) seen.set(rel, `link:${sfs.readlinkSync(abs)}`);
			else if (dirent.isDirectory()) {
				seen.set(rel, null);
				walk(abs, rel);
			} else seen.set(rel, sfs.readFileSync(abs).toString("base64"));
		}
	}
	walk(root, "");
	return seen;
}

/**
 * The clean tree every row lands in: a chain of folders each holding a proposed spec, down
 * to the great-grandchild, and a clean proposed sibling at every level, beside the module
 * and outside it.
 */
function buildCleanTree(root: string): void {
	for (const rel of ["", "s0", "a", "a/s1", "a/b", "a/b/s2", "a/b/c", "a/b/c/s3"]) {
		put(root, `${MODULE}/${rel === "" ? "" : `${rel}/`}.aide`, PROPOSED);
	}
	put(root, "plans/sibling/.aide", PROPOSED);
	put(root, "plans/sibling/deep/.aide", PROPOSED);
	put(root, "src/code.ts", "export {};\n");
}

/** Removes one entry; a link is unlinked, never followed. */
function removeEntry(abs: string): void {
	const found = sfs.lstatSync(abs, { throwIfNoEntry: false });
	if (found === undefined) return;
	if (!found.isSymbolicLink()) {
		sfs.rmSync(abs, { recursive: true, force: true, maxRetries: 5 });
		return;
	}
	try {
		sfs.unlinkSync(abs);
	} catch {
		sfs.rmdirSync(abs);
	}
}

/** Puts the tree back to the clean snapshot: removes what is extra, rewrites what differs, recreates what is missing. */
function restore(root: string, clean: Snapshot): void {
	const now = snapshot(root);
	const forget = (rel: string): void => {
		for (const key of [...now.keys()]) if (key === rel || key.startsWith(`${rel}/`)) now.delete(key);
	};
	const extras = [...now.keys()].filter((rel) => !clean.has(rel)).sort((a, b) => a.length - b.length);
	for (const rel of extras) {
		if (!now.has(rel)) continue;
		removeEntry(join(root, ...rel.split("/")));
		forget(rel);
	}
	for (const [rel, value] of [...clean.entries()].sort((a, b) => a[0].length - b[0].length)) {
		const abs = join(root, ...rel.split("/"));
		if (now.has(rel) && now.get(rel) === value) continue;
		if (now.has(rel)) {
			removeEntry(abs);
			forget(rel);
		}
		if (value === null) sfs.mkdirSync(abs, { recursive: true });
		else if (value.startsWith("link:")) throw new Error(`the clean tree holds a link at ${rel}; restore does not recreate links`);
		else put(root, rel, Buffer.from(value, "base64"));
	}
}

function clearFakes(): void {
	faked.readFileFails.clear();
	faked.readdirFails.clear();
	faked.linkNames.clear();
	vi.mocked(mocked.rename).mockClear();
	vi.mocked(mocked.unlink).mockClear();
	vi.mocked(mocked.rmdir).mockClear();
	vi.mocked(mocked.mkdir).mockClear();
	vi.mocked(mocked.writeFile).mockClear();
}

/**
 * Registers one clean tree for the enclosing describe: built once, listed once, put back
 * to its clean snapshot after every test. When a test leaves something the restore cannot
 * undo, the tree is rebuilt from nothing before the next one and that test fails.
 */
function useCleanTree(): Tree {
	const tree: Tree = { root: "", clean: new Map(), code: "" };

	beforeAll(async () => {
		tree.root = sfs.realpathSync(sfs.mkdtempSync(join(tmpdir(), "aide-discard-blockers-")));
		buildCleanTree(tree.root);
		tree.clean = snapshot(tree.root);
		const listed = await discard(tree.root, { path: MODULE });
		if (listed.kind !== "listed") throw new Error(`the clean tree did not list: ${JSON.stringify(listed)}`);
		tree.code = listed.listing.code;
	});

	afterAll(() => {
		sfs.rmSync(tree.root, { recursive: true, force: true, maxRetries: 5 });
	});

	beforeEach(clearFakes);

	afterEach(() => {
		clearFakes();
		restore(tree.root, tree.clean);
		try {
			expect(snapshot(tree.root)).toEqual(tree.clean);
		} catch (error) {
			for (const dirent of sfs.readdirSync(tree.root)) removeEntry(join(tree.root, dirent));
			buildCleanTree(tree.root);
			throw error;
		}
	});

	return tree;
}

/** What a row does to a folder: where it is, how to write into it, and how to fake what the platform will not make. */
type Place = {
	root: string;
	dir: string;
	abs: string;
	put: (name: string, content?: string | Buffer) => void;
	makeFolder: (name: string) => void;
	faked: typeof faked;
};

type Row = { label: string; name: string; why: Blocker["why"]; place: (at: Place) => void };

const CODE_FILES = ["index.ts", "main.py", "package.json", "Dockerfile", "style.css", "data.bin"];
const WORK_FILES = ["plan.aide", "brief.aide", "todo.aide"] as const;
const WORK_CONTENT: [string, string][] = [
	["proposed", "---\nstatus: proposed\n---\n"],
	["approved", "---\nstatus: approved\n---\n"],
	["completed", "---\nstatus: completed\n---\n"],
	["abandoned", "---\nstatus: abandoned\n---\n"],
	["recording nothing", "just text\n"],
];

const SPEC_ROWS: [string, string, Blocker["why"]][] = [
	["an approved intent spec", "---\napproval: approved\n---\n", "approved"],
	["an intent spec recording no approval", "---\nalignment: unreviewed\n---\n", "no-approval"],
	["an intent spec with an invalid approval", "---\napproval: maybe\n---\n", "approval-unreadable"],
	["an intent spec with broken YAML", "---\napproval: [unclosed\nkey: : :\n---\n", "approval-unreadable"],
	["an intent spec with an unclosed block", "---\napproval: proposed\nno closing line\n", "approval-unreadable"],
];

/** Builds one table row: a label, the name the blocker has in the folder, why it blocks, and how to place it. */
function makeRow(label: string, name: string, why: Blocker["why"], place: Row["place"]): Row {
	return { label, name, why, place };
}

/** The refusal a call must come to when exactly one entry blocks the module folder. */
function makeBlockedRefusal(path: string, why: Blocker["why"]): { kind: "blocked"; blockers: Blocker[] } {
	return { kind: "blocked", blockers: [{ path, why }] };
}

/** A row that places one file with the given content under its own name. */
function makeFileRow(label: string, name: string, why: Blocker["why"], content: string): Row {
	return makeRow(label, name, why, (at) => at.put(name, content));
}

/** A row that places a link to a file or folder, faking it where the platform will not make a real one. */
function makeLinkRow(label: string, name: string, target: string, kind: "file" | "folder"): Row {
	return makeRow(label, name, "link", (at) => {
		const targetAbs = join(at.root, target);
		if (kind === "file") sfs.writeFileSync(targetAbs, "x");
		else sfs.mkdirSync(targetAbs);
		try {
			sfs.symlinkSync(targetAbs, join(at.abs, name), kind === "file" ? "file" : "junction");
		} catch {
			at.faked.linkNames.set(at.abs, [name]);
		}
	});
}

const ROWS: Row[] = [
	...CODE_FILES.map((name) => makeFileRow(`code file ${name}`, name, "not-a-spec", "x\n")),
	...WORK_FILES.flatMap((file) =>
		WORK_CONTENT.map(([status, content]) =>
			makeFileRow(`${file} that is ${status}`, file, file.replace(".aide", "") as Blocker["why"], content),
		),
	),
	makeFileRow("research.aide", "research.aide", "not-a-spec", PROPOSED),
	makeFileRow("another .aide name", "notes.aide", "not-a-spec", PROPOSED),
	makeFileRow("README.md", "README.md", "not-a-spec", "# hi\n"),
	makeFileRow("a hidden file", ".env", "not-a-spec", "A=1\n"),
	makeFileRow("an empty file with no extension", "LICENSE", "not-a-spec", ""),
	makeFileRow("an empty index.ts", "index.ts", "not-a-spec", ""),
	makeLinkRow("a link to a file", "link-to-file", "link-target.txt", "file"),
	makeLinkRow("a link to a folder", "link-to-folder", "link-target-folder", "folder"),
	makeRow("a hidden folder holding one file", ".hid", "hidden-folder", (at) => at.put(".hid/file.txt", "x")),
	makeRow("an empty hidden folder", ".empty", "hidden-folder", (at) => at.makeFolder(".empty")),
	makeRow("node_modules holding one file", "node_modules", "build-or-dependency", (at) =>
		at.put("node_modules/pkg/index.js", "x"),
	),
	makeRow("a dist folder holding one file", "dist", "build-or-dependency", (at) => at.put("dist/out.js", "x")),
	makeRow("an unreadable file (judged by name, never opened)", "secret.txt", "not-a-spec", (at) => {
		at.put("secret.txt", "x");
		at.faked.readFileFails.add(join(at.abs, "secret.txt"));
	}),
	makeRow("an unreadable folder", "locked", "unreadable", (at) => {
		at.makeFolder("locked");
		at.faked.readdirFails.add(join(at.abs, "locked"));
	}),
	makeRow("an intent spec that cannot be read", ".aide", "unreadable", (at) => {
		at.put(".aide", PROPOSED);
		at.faked.readFileFails.add(join(at.abs, ".aide"));
	}),
	...SPEC_ROWS.map(([label, content, why]) => makeFileRow(label, ".aide", why, content)),
];

function placeAt(root: string, depth: string): Place {
	const dir = depth === "" ? MODULE : `${MODULE}/${depth}`;
	const abs = join(root, ...dir.split("/"));
	return {
		root,
		dir,
		abs,
		put: (name, content = "") => put(root, `${dir}/${name}`, content),
		makeFolder: (name) => void sfs.mkdirSync(join(abs, name), { recursive: true }),
		faked,
	};
}

/**
 * What a confirmed call must come to for one row: refused as blocked, naming exactly the
 * row's path, with the whole tree equal to `placed` and nothing renamed, unlinked, removed
 * or written.
 */
async function expectRefusedUntouched({ tree, row, at, confirm, placed }: {
	tree: Tree;
	row: Row;
	at: Place;
	confirm: string;
	placed: Snapshot;
}): Promise<void> {
	const result = await discard(tree.root, { path: MODULE, confirm });

	expect(result).toEqual({
		kind: "refused",
		path: MODULE,
		refusal: makeBlockedRefusal(`${at.dir}/${row.name}`, row.why),
	});
	const report = formatResult(result);
	expect(report.isError).toBe(true);
	expect(report.text).toContain(`${at.dir}/${row.name}`);
	expect(snapshot(tree.root)).toEqual(placed);
	expect(vi.mocked(mocked.rename)).not.toHaveBeenCalled();
	expect(vi.mocked(mocked.unlink)).not.toHaveBeenCalled();
	expect(vi.mocked(mocked.rmdir)).not.toHaveBeenCalled();
	expect(vi.mocked(mocked.mkdir)).not.toHaveBeenCalled();
	expect(vi.mocked(mocked.writeFile)).not.toHaveBeenCalled();
}

describe("the blocker table: a folder is discardable only when nothing but proposed intent specs sits in it at any depth", () => {
	describe.each(DEPTHS)("a blocker %s", (_depthLabel, depth) => {
		const tree = useCleanTree();

		it.each(ROWS.map((row) => [row.label, row] as const))("stops every call for %s", async (_label, row) => {
			const at = placeAt(tree.root, depth);
			row.place(at);
			const placed = snapshot(tree.root);

			// Added after the listing: the clean listing's own code.
			await expectRefusedUntouched({ tree, row, at, confirm: tree.code, placed });

			// Present before the listing: list and the listing refuse and hold no confirm code.
			const listedByList = await list({ root: tree.root, path: MODULE });
			expect(listedByList).toEqual({
				kind: "refused",
				refusal: makeBlockedRefusal(`${at.dir}/${row.name}`, row.why),
			});
			expect(JSON.stringify(listedByList)).not.toMatch(/[0-9a-f]{64}/);
			expect(snapshot(tree.root)).toEqual(placed);

			const listed = await discard(tree.root, { path: MODULE });
			expect(listed.kind).toBe("refused");
			expect(formatResult(listed).text).not.toMatch(/[0-9a-f]{64}/);
			expect(snapshot(tree.root)).toEqual(placed);

			// A made-up code, and the code of the tree without the blocker.
			await expectRefusedUntouched({ tree, row, at, confirm: "0".repeat(64), placed });
			await expectRefusedUntouched({ tree, row, at, confirm: tree.code, placed });
		});

		it("is still the clean tree after every row: a listing gives the code it gave at the start", async () => {
			const listed = await discard(tree.root, { path: MODULE });
			expect(listed.kind).toBe("listed");
			if (listed.kind === "listed") expect(listed.listing.code).toBe(tree.code);
		});
	});

	describe("outside the table", () => {
		const tree = useCleanTree();

		it("lists the clean tree the rows are placed in, so only the row stops a call", async () => {
			const before = snapshot(tree.root);
			const result = await list({ root: tree.root, path: MODULE });
			expect(result.kind).toBe("ready");
			expect(snapshot(tree.root)).toEqual(before);
		});

		it("names several blockers at different depths, all of them, in listing order", async () => {
			put(tree.root, `${MODULE}/README.md`, "x");
			put(tree.root, `${MODULE}/a/b/plan.aide`, "---\nstatus: completed\n---\n");
			put(tree.root, `${MODULE}/a/b/c/index.ts`, "x");
			const result = await list({ root: tree.root, path: MODULE });
			expect(result).toEqual({
				kind: "refused",
				refusal: {
					kind: "blocked",
					blockers: [
						{ path: `${MODULE}/README.md`, why: "not-a-spec" },
						{ path: `${MODULE}/a/b/c/index.ts`, why: "not-a-spec" },
						{ path: `${MODULE}/a/b/plan.aide`, why: "plan" },
					],
				},
			});
		});

		it("refuses a folder with proposed children and no spec of its own", async () => {
			sfs.rmSync(join(tree.root, "plans", "mod", ".aide"));
			expect(await list({ root: tree.root, path: MODULE })).toEqual({ kind: "refused", refusal: { kind: "no-spec" } });
		});
	});
});
