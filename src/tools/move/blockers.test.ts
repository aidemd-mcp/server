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

vi.mock("@/service/observer/event/record/move/index.js", () => ({
	default: vi.fn(async () => ({ logged: "written", delivered: false })),
}));

vi.mock("node:fs/promises", async (importOriginal) => {
	const actual = await importOriginal<typeof import("node:fs/promises")>();
	const denied = () => Object.assign(new Error("denied"), { code: "EACCES" });
	return {
		...actual,
		rename: vi.fn(actual.rename),
		writeFile: vi.fn(actual.writeFile),
		mkdir: vi.fn(actual.mkdir),
		readFile: vi.fn(async (path: string, ...rest: never[]) => {
			if (faked.readFileFails.has(String(path))) throw denied();
			return (actual.readFile as (...args: unknown[]) => unknown)(path, ...rest);
		}),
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
import recordMove from "@/service/observer/event/record/move/index.js";

const { default: prepare } = await import("./prepare/index.js");
const { default: move } = await import("./index.js");
const { default: formatResult } = await import("./formatResult/index.js");

vi.setConfig({ testTimeout: 30_000, hookTimeout: 30_000 });

const PROPOSED = "---\napproval: proposed\n---\n\nbody\n";

/** The module folder's project path, where it would go, and the three depths a row is placed at: the folder itself, a child, a great-grandchild. */
const MODULE = "plans/mod";
const DESTINATION = "plans/moved";
const DEPTHS = [
	["in the folder itself", ""],
	["in a child", "a"],
	["in a great-grandchild", "a/b/c"],
] as const;

type Snapshot = Map<string, string | null>;

/** One clean tree shared by the tests of a describe block: where it is, its whole snapshot while clean, and the confirm code of its preview. */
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
 * to the great-grandchild, a clean proposed sibling at every level beside the module and
 * outside it, a spec above the destination and a session record naming the module.
 */
function buildCleanTree(root: string): void {
	for (const rel of ["", "s0", "a", "a/s1", "a/b", "a/b/s2", "a/b/c", "a/b/c/s3"]) {
		put(root, `${MODULE}/${rel === "" ? "" : `${rel}/`}.aide`, PROPOSED);
	}
	put(root, "plans/.aide", PROPOSED);
	put(root, "plans/sibling/.aide", PROPOSED);
	put(root, "plans/sibling/deep/.aide", PROPOSED);
	put(root, "src/code.ts", "export {};\n");
	put(root, ".aide/session.aide", `Working on ${MODULE} today.\n`);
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
	vi.mocked(mocked.writeFile).mockClear();
	vi.mocked(mocked.mkdir).mockClear();
	vi.mocked(recordMove).mockClear();
}

/**
 * Registers one clean tree for the enclosing describe: built once, previewed once, put back
 * to its clean snapshot after every test. When a test leaves something the restore cannot
 * undo, the tree is rebuilt from nothing before the next one and that test fails.
 */
function useCleanTree(): Tree {
	const tree: Tree = { root: "", clean: new Map(), code: "" };

	beforeAll(async () => {
		tree.root = sfs.realpathSync(sfs.mkdtempSync(join(tmpdir(), "aide-move-blockers-")));
		buildCleanTree(tree.root);
		tree.clean = snapshot(tree.root);
		const previewed = await move(tree.root, { from: MODULE, to: DESTINATION });
		if (previewed.kind !== "preview") throw new Error(`the clean tree did not preview: ${JSON.stringify(previewed)}`);
		tree.code = previewed.plan.code;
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

/** Intent specs that block a move: only an approval that cannot be read does (approved and none pass here). */
const SPEC_ROWS: [string, string, Blocker["why"]][] = [
	["an intent spec with an invalid approval", "---\napproval: maybe\n---\n", "approval-unreadable"],
	["an intent spec with broken YAML", "---\napproval: [unclosed\nkey: : :\n---\n", "approval-unreadable"],
	["an intent spec with an unclosed block", "---\napproval: proposed\nno closing line\n", "approval-unreadable"],
];

const ROWS: Row[] = [
	...CODE_FILES.map(
		(name): Row => ({ label: `code file ${name}`, name, why: "not-a-spec", place: (at) => at.put(name, "x\n") }),
	),
	...WORK_FILES.flatMap((file) =>
		WORK_CONTENT.map(
			([status, content]): Row => ({
				label: `${file} that is ${status}`,
				name: file,
				why: file.replace(".aide", "") as Blocker["why"],
				place: (at) => at.put(file, content),
			}),
		),
	),
	{ label: "research.aide", name: "research.aide", why: "not-a-spec", place: (at) => at.put("research.aide", PROPOSED) },
	{ label: "another .aide name", name: "notes.aide", why: "not-a-spec", place: (at) => at.put("notes.aide", PROPOSED) },
	{ label: "README.md", name: "README.md", why: "not-a-spec", place: (at) => at.put("README.md", "# hi\n") },
	{ label: "a hidden file", name: ".env", why: "not-a-spec", place: (at) => at.put(".env", "A=1\n") },
	{ label: "an empty file with no extension", name: "LICENSE", why: "not-a-spec", place: (at) => at.put("LICENSE", "") },
	{ label: "an empty index.ts", name: "index.ts", why: "not-a-spec", place: (at) => at.put("index.ts", "") },
	{
		label: "a link to a file",
		name: "link-to-file",
		why: "link",
		place: (at) => {
			sfs.writeFileSync(join(at.root, "link-target.txt"), "x");
			try {
				sfs.symlinkSync(join(at.root, "link-target.txt"), join(at.abs, "link-to-file"), "file");
			} catch {
				at.faked.linkNames.set(at.abs, ["link-to-file"]);
			}
		},
	},
	{
		label: "a link to a folder",
		name: "link-to-folder",
		why: "link",
		place: (at) => {
			sfs.mkdirSync(join(at.root, "link-target-folder"));
			try {
				sfs.symlinkSync(join(at.root, "link-target-folder"), join(at.abs, "link-to-folder"), "junction");
			} catch {
				at.faked.linkNames.set(at.abs, ["link-to-folder"]);
			}
		},
	},
	{
		label: "a hidden folder holding one file",
		name: ".hid",
		why: "hidden-folder",
		place: (at) => at.put(".hid/file.txt", "x"),
	},
	{ label: "an empty hidden folder", name: ".empty", why: "hidden-folder", place: (at) => at.makeFolder(".empty") },
	{
		label: "node_modules holding one file",
		name: "node_modules",
		why: "build-or-dependency",
		place: (at) => at.put("node_modules/pkg/index.js", "x"),
	},
	{
		label: "a dist folder holding one file",
		name: "dist",
		why: "build-or-dependency",
		place: (at) => at.put("dist/out.js", "x"),
	},
	{
		label: "an unreadable file (judged by name, never opened)",
		name: "secret.txt",
		why: "not-a-spec",
		place: (at) => {
			at.put("secret.txt", "x");
			at.faked.readFileFails.add(join(at.abs, "secret.txt"));
		},
	},
	{
		label: "an unreadable folder",
		name: "locked",
		why: "unreadable",
		place: (at) => {
			at.makeFolder("locked");
			at.faked.readdirFails.add(join(at.abs, "locked"));
		},
	},
	{
		label: "an intent spec that cannot be read",
		name: ".aide",
		why: "unreadable",
		place: (at) => {
			at.put(".aide", PROPOSED);
			at.faked.readFileFails.add(join(at.abs, ".aide"));
		},
	},
	...SPEC_ROWS.map(
		([label, content, why]): Row => ({ label, name: ".aide", why, place: (at) => at.put(".aide", content) }),
	),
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
 * row's path, with the whole tree equal to `placed` and nothing written, moved or recorded.
 */
async function expectRefusedUntouched({ tree, row, at, confirm, placed }: {
	tree: Tree;
	row: Row;
	at: Place;
	confirm: string;
	placed: Snapshot;
}): Promise<void> {
	const result = await move(tree.root, { from: MODULE, to: DESTINATION, confirm });

	expect(result).toEqual({
		kind: "refused",
		from: MODULE,
		to: DESTINATION,
		refusal: { kind: "blocked", blockers: [{ path: `${at.dir}/${row.name}`, why: row.why }] },
	});
	const report = formatResult(result);
	expect(report.isError).toBe(true);
	expect(report.text).toContain(`${at.dir}/${row.name}`);
	expect(snapshot(tree.root)).toEqual(placed);
	expect(vi.mocked(mocked.rename)).not.toHaveBeenCalled();
	expect(vi.mocked(mocked.writeFile)).not.toHaveBeenCalled();
	expect(vi.mocked(mocked.mkdir)).not.toHaveBeenCalled();
	expect(vi.mocked(recordMove)).not.toHaveBeenCalled();
}

describe("the blocker table: a folder moves only when nothing but intent specs with a readable approval sits in it at any depth", () => {
	describe.each(DEPTHS)("a blocker %s", (_depthLabel, depth) => {
		const tree = useCleanTree();

		it.each(ROWS.map((row) => [row.label, row] as const))("stops every call for %s", async (_label, row) => {
			const at = placeAt(tree.root, depth);
			row.place(at);
			const placed = snapshot(tree.root);

			// Added after the preview: the clean preview's own code.
			await expectRefusedUntouched({ tree, row, at, confirm: tree.code, placed });

			// Present before the preview: prepare and the preview refuse and hold no confirm code.
			const prepared = await prepare({ root: tree.root, from: MODULE, to: DESTINATION });
			expect(prepared).toEqual({
				kind: "refused",
				refusal: { kind: "blocked", blockers: [{ path: `${at.dir}/${row.name}`, why: row.why }] },
			});
			expect(JSON.stringify(prepared)).not.toMatch(/[0-9a-f]{64}/);
			expect(snapshot(tree.root)).toEqual(placed);

			const previewed = await move(tree.root, { from: MODULE, to: DESTINATION });
			expect(previewed.kind).toBe("refused");
			expect(formatResult(previewed).text).not.toMatch(/[0-9a-f]{64}/);
			expect(snapshot(tree.root)).toEqual(placed);

			// A made-up code, and the code of the tree without the blocker.
			await expectRefusedUntouched({ tree, row, at, confirm: "0".repeat(64), placed });
			await expectRefusedUntouched({ tree, row, at, confirm: tree.code, placed });
		});

		it("is still the clean tree after every row: a preview gives the code it gave at the start", async () => {
			const previewed = await move(tree.root, { from: MODULE, to: DESTINATION });
			expect(previewed.kind).toBe("preview");
			if (previewed.kind === "preview") expect(previewed.plan.code).toBe(tree.code);
		});
	});

	describe("outside the table", () => {
		const tree = useCleanTree();

		it("prepares the clean tree the rows are placed in, so only the row stops a call", async () => {
			const before = snapshot(tree.root);
			const result = await prepare({ root: tree.root, from: MODULE, to: DESTINATION });
			expect(result.kind).toBe("ready");
			expect(snapshot(tree.root)).toEqual(before);
		});

		it("names several blockers at different depths, all of them, in listing order", async () => {
			put(tree.root, `${MODULE}/README.md`, "x");
			put(tree.root, `${MODULE}/a/b/plan.aide`, "---\nstatus: completed\n---\n");
			put(tree.root, `${MODULE}/a/b/c/index.ts`, "x");
			put(tree.root, `${MODULE}/s0/.aide`, "---\napproval: maybe\n---\n");
			const result = await prepare({ root: tree.root, from: MODULE, to: DESTINATION });
			expect(result).toEqual({
				kind: "refused",
				refusal: {
					kind: "blocked",
					blockers: [
						{ path: `${MODULE}/README.md`, why: "not-a-spec" },
						{ path: `${MODULE}/a/b/c/index.ts`, why: "not-a-spec" },
						{ path: `${MODULE}/a/b/plan.aide`, why: "plan" },
						{ path: `${MODULE}/s0/.aide`, why: "approval-unreadable" },
					],
				},
			});
		});

		it.each([
			["approved", "---\napproval: approved\n---\n"],
			["recording no approval", "---\nalignment: unreviewed\n---\n"],
		])("lets an intent spec %s pass at every depth", async (_label, content) => {
			for (const [, depth] of DEPTHS) {
				put(tree.root, `${placeAt(tree.root, depth).dir}/${depth === "" ? "" : "pass/"}.aide`, content);
			}
			const result = await prepare({ root: tree.root, from: MODULE, to: DESTINATION });
			expect(result.kind).toBe("ready");
		});

		it("refuses a folder with proposed children and no spec of its own", async () => {
			sfs.rmSync(join(tree.root, "plans", "mod", ".aide"));
			expect(await prepare({ root: tree.root, from: MODULE, to: DESTINATION })).toEqual({
				kind: "refused",
				refusal: { kind: "no-spec" },
			});
		});
	});
});
