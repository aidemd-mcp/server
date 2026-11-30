import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";

vi.mock("node:fs/promises", async (importOriginal) => {
	const actual = await importOriginal<typeof import("node:fs/promises")>();
	return {
		...actual,
		rename: vi.fn(actual.rename),
		unlink: vi.fn(actual.unlink),
		rmdir: vi.fn(actual.rmdir),
		mkdir: vi.fn(actual.mkdir),
		writeFile: vi.fn(actual.writeFile),
		lstat: vi.fn(actual.lstat),
	};
});

import * as fsp from "node:fs/promises";
import list from "../list/index.js";
import remove from "./index.js";
import type { Listing } from "../types/index.js";

// A slow disk or a loaded machine must not turn into a false failure: every test here does real file work.
vi.setConfig({ testTimeout: 60_000, hookTimeout: 60_000 });

/** The real filesystem: the test's own work (building, reading, planting) never goes through the mocks. */
const realFs = await vi.importActual<typeof import("node:fs/promises")>("node:fs/promises");

const PROPOSED = "---\napproval: proposed\n---\n\n";

/** The calls of one clean run on the tree `plant` builds: counted by one test below, so the fault table covers each one. */
const CLEAN_RUN = { mkdir: 3, rename: 5, writeFile: 4, unlink: 8, rmdir: 9 } as const;

type Op = "rename" | "unlink" | "rmdir" | "mkdir" | "writeFile" | "lstat";
const OPS: Op[] = ["rename", "unlink", "rmdir", "mkdir", "writeFile", "lstat"];

/** One call the code under test made to a mocked function, `n` counting that function's calls under the scenario's root. */
type Call = { op: Op; path: string; to: string | null; n: number };
type Hook = { phase: "before" | "after"; match: (call: Call) => boolean; run: (call: Call) => Promise<void>; ran: boolean };
type Fault = { match: (call: Call) => boolean; error: Error; hit: boolean };

/**
 * What one test injects into the shared `node:fs/promises` mocks, and what they saw. The mocks
 * are installed once and look the scenario up per call, and they act only on paths under the
 * scenario's own root: work still running from a test that timed out can never consume the
 * next test's fault or count in its tallies. Every injected action records that it ran.
 */
type Scenario = {
	root: string;
	counts: Record<Op, number>;
	hooks: Hook[];
	faults: Fault[];
	/** The set-aside module's place, known once the first rename has been asked for. */
	folderAbs: string | null;
	/** The work folder's place, known once the first mkdir has been asked for. */
	workAbs: string | null;
	rmdirOptions: unknown[];
	/** How many mutating calls have finished, the last of them, and every one's operation in order. */
	mutations: number;
	lastMutation: Call | null;
	log: Op[];
};

const MUTATING: ReadonlySet<Op> = new Set(["rename", "unlink", "rmdir", "mkdir", "writeFile"]);

let scenario: Scenario | null = null;
let root: string;

function mine(path: unknown): Scenario | null {
	return scenario !== null && String(path).startsWith(scenario.root) ? scenario : null;
}

function wrap(op: Op, real: (...args: unknown[]) => Promise<unknown>) {
	return async (...args: unknown[]): Promise<unknown> => {
		const s = mine(args[0]);
		if (s === null) return real(...args);
		s.counts[op] += 1;
		const call: Call = { op, path: String(args[0]), to: op === "rename" ? String(args[1]) : null, n: s.counts[op] };
		if (op === "rename" && call.n === 1) s.folderAbs = call.to;
		if (op === "mkdir" && call.n === 1) s.workAbs = call.path;
		if (op === "rmdir") s.rmdirOptions.push(args[1]);
		for (const hook of s.hooks) {
			if (hook.ran || hook.phase !== "before" || !hook.match(call)) continue;
			hook.ran = true;
			await hook.run(call);
		}
		for (const fault of s.faults) {
			if (!fault.match(call)) continue;
			fault.hit = true;
			throw fault.error;
		}
		const result = await real(...args);
		if (MUTATING.has(op)) {
			s.mutations += 1;
			s.lastMutation = call;
			s.log.push(op);
		}
		for (const hook of s.hooks) {
			if (hook.ran || hook.phase !== "after" || !hook.match(call)) continue;
			hook.ran = true;
			await hook.run(call);
		}
		return result;
	};
}

beforeEach(async () => {
	root = await realFs.realpath(await realFs.mkdtemp(join(tmpdir(), "aide-discard-remove-")));
	const counts = Object.fromEntries(OPS.map((op) => [op, 0])) as Record<Op, number>;
	scenario = {
		root,
		counts,
		hooks: [],
		faults: [],
		folderAbs: null,
		workAbs: null,
		rmdirOptions: [],
		mutations: 0,
		lastMutation: null,
		log: [],
	};
	for (const op of OPS) {
		vi.mocked(fsp[op] as (...args: unknown[]) => Promise<unknown>).mockImplementation(
			wrap(op, realFs[op] as (...args: unknown[]) => Promise<unknown>),
		);
	}
});

afterEach(async () => {
	const finished = root;
	scenario = null;
	for (const op of OPS) {
		vi.mocked(fsp[op] as (...args: unknown[]) => Promise<unknown>).mockImplementation(
			realFs[op] as (...args: unknown[]) => Promise<unknown>,
		);
	}
	await realFs.rm(finished, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 });
});

function active(): Scenario {
	if (scenario === null) throw new Error("no scenario: called outside a test");
	return scenario;
}

/** Runs `run` at the first call that matches, before or after the real one, and records that it did. */
function hookAt(phase: Hook["phase"], match: Hook["match"], run: Hook["run"]): Hook {
	const hook: Hook = { phase, match, run, ran: false };
	active().hooks.push(hook);
	return hook;
}

/** The nth call of an operation, the way tests count calls of a clean run. */
function nth(op: Op, n: number): Hook["match"] {
	return (call) => call.op === op && call.n === n;
}

/** Makes every call that matches throw; the returned fault says whether one did. */
function failWhen(match: Fault["match"], message = "refused"): Fault {
	const fault: Fault = { match, error: new Error(message), hit: false };
	active().faults.push(fault);
	return fault;
}

function failAt(op: Op, n: number): Fault {
	return failWhen(nth(op, n), `${op} refused`);
}

async function put(rel: string, content: string): Promise<void> {
	const abs = join(root, rel);
	await realFs.mkdir(dirname(abs), { recursive: true });
	await realFs.writeFile(abs, content);
}

/** The listed specs in listing order: the module's own, then one per level of a chain, so every one has its own bytes. */
const SPECS = ["plans/mod/.aide", "plans/mod/a/.aide", "plans/mod/a/b/.aide", "plans/mod/a/b/c/.aide"];

function specBytes(rel: string): string {
	return `${PROPOSED}body of ${rel}\n`;
}

/** A parent with a sibling and a chain of folders each holding a clean proposed spec, and empty folders. */
async function plant(): Promise<void> {
	await put("plans/keep.txt", "keep");
	await put("plans/sibling/.aide", specBytes("plans/sibling/.aide"));
	for (const rel of SPECS) await put(rel, specBytes(rel));
	await realFs.mkdir(join(root, "plans/mod/empty/inner"), { recursive: true });
}

async function listed(): Promise<Listing> {
	const result = await list({ root, path: "plans/mod" });
	if (result.kind !== "ready") throw new Error(`expected a listing, got ${JSON.stringify(result)}`);
	return result.listing;
}

/** Every path under `dir` with its bytes (folders as null, links as their target), read with the real filesystem. */
async function snapshotOf(dir: string): Promise<Map<string, string | null>> {
	const seen = new Map<string, string | null>();
	async function walk(folder: string, prefix: string): Promise<void> {
		for (const dirent of await realFs.readdir(folder, { withFileTypes: true })) {
			const rel = prefix === "" ? dirent.name : `${prefix}/${dirent.name}`;
			const abs = join(folder, dirent.name);
			if (dirent.isSymbolicLink()) seen.set(rel, `link:${await realFs.readlink(abs)}`);
			else if (dirent.isDirectory()) {
				seen.set(rel, null);
				await walk(abs, rel);
			} else seen.set(rel, (await realFs.readFile(abs)).toString("base64"));
		}
	}
	await walk(dir, "");
	return seen;
}

function snapshot(): Promise<Map<string, string | null>> {
	return snapshotOf(root);
}

/** The snapshot as it would be with the module folder's own paths removed. */
function without(snap: Map<string, string | null>, prefix: string): Map<string, string | null> {
	return new Map([...snap].filter(([rel]) => rel !== prefix && !rel.startsWith(`${prefix}/`)));
}

function base64(text: string): string {
	return Buffer.from(text).toString("base64");
}

async function asideFolders(): Promise<string[]> {
	return (await realFs.readdir(join(root, "plans"))).filter((name) => name.includes(".aide-discard-"));
}

/** Where the work folder is, from the module folder's set-aside place. */
function workAbs(): string {
	return active().workAbs ?? dirname(active().folderAbs ?? "");
}

/** The result's leftovers, or an empty list for a result that has none. */
function leftoversOf(result: Awaited<ReturnType<typeof remove>>): string[] {
	return result.kind === "failed" ? result.leftovers : [];
}

/** Every listed spec's bytes are on disk, at their own path or at a place the report names. */
async function expectNothingLost(result: Awaited<ReturnType<typeof remove>>): Promise<void> {
	const files = await snapshot();
	const report = leftoversOf(result).join("\n");
	for (const rel of SPECS) {
		const bytes = base64(specBytes(rel));
		if (files.get(rel) === bytes) continue;
		const places = [...files].filter(([, found]) => found === bytes).map(([place]) => join(root, ...place.split("/")));
		expect(places.length, `${rel} has no bytes on disk`).toBeGreaterThan(0);
		expect(
			places.some((place) => report.includes(place)),
			`${rel} is at ${places.join(", ")} and the report does not name it:\n${report}`,
		).toBe(true);
	}
}

async function inoOf(rel: string): Promise<bigint> {
	return (await realFs.stat(join(root, rel), { bigint: true })).ino;
}

async function makeLink(target: string, path: string): Promise<void> {
	try {
		await realFs.symlink(target, path, "junction");
	} catch {
		await realFs.symlink(target, path, "dir");
	}
}

let aways = 0;

/** Moves a folder out of the way (kept, so no byte is lost) and leaves a junction to `outside` at its place. */
async function swapForLink(path: string, outside: string): Promise<void> {
	aways += 1;
	await realFs.mkdir(join(root, "away"), { recursive: true });
	await realFs.rename(path, join(root, "away", String(aways)));
	await makeLink(outside, path);
}

describe("remove", () => {
	describe("done", () => {
		it("removes the whole folder with nested and empty folders; the parent and siblings keep their bytes and nothing is left beside it", async () => {
			await plant();
			const listing = await listed();
			const before = await snapshot();

			const result = await remove({ listing });

			expect(result).toEqual({ kind: "removed", workLeft: null });
			expect(await snapshot()).toEqual(without(before, "plans/mod"));
			expect(await asideFolders()).toEqual([]);
		});

		it("keeps the parent folder when it becomes empty", async () => {
			await put("plans/mod/.aide", specBytes("plans/mod/.aide"));
			const listing = await listed();

			expect(await remove({ listing })).toEqual({ kind: "removed", workLeft: null });

			expect(await realFs.readdir(join(root, "plans"))).toEqual([]);
		});

		it("never calls a recursive delete: rmdir is never given a recursive option", async () => {
			await plant();
			await remove({ listing: await listed() });

			const { rmdirOptions } = active();
			expect(rmdirOptions.length).toBeGreaterThan(0);
			for (const options of rmdirOptions) expect(options).toBeUndefined();
		});

		it("makes exactly these calls in a clean run: the counts the fault table below is built from", async () => {
			await plant();
			await remove({ listing: await listed() });

			const { counts } = active();
			expect({ mkdir: counts.mkdir, rename: counts.rename, writeFile: counts.writeFile, unlink: counts.unlink, rmdir: counts.rmdir }).toEqual(
				CLEAN_RUN,
			);
		});

		it("a handle opened for reading before the call leaves either a full removal or the tree as it was", async () => {
			await plant();
			const listing = await listed();
			const before = await snapshot();
			const handle = await realFs.open(join(root, "plans/mod/a/.aide"), "r");

			let result: Awaited<ReturnType<typeof remove>>;
			try {
				result = await remove({ listing });
			} finally {
				await handle.close();
			}

			if (result.kind === "removed") expect(await snapshot()).toEqual(without(before, "plans/mod"));
			else {
				expect(leftoversOf(result)).toEqual([]);
				expect(await snapshot()).toEqual(before);
			}
		});

		it("lstat failing for the module itself: changed, nothing moved", async () => {
			await plant();
			const listing = await listed();
			const before = await snapshot();
			const fault = failWhen((call) => call.op === "lstat" && call.path === listing.abs, "EIO");

			expect(await remove({ listing })).toEqual({ kind: "changed" });

			expect(fault.hit).toBe(true);
			expect(active().counts.rename).toBe(0);
			expect(await snapshot()).toEqual(before);
		});
	});

	describe("a change after the listing", () => {
		it.each([
			["a file added", async () => put("plans/mod/a/new.txt", "x")],
			["a file changed", async () => put("plans/mod/a/.aide", `${PROPOSED}more\n`)],
			["a file removed", async () => realFs.rm(join(root, "plans/mod/a/b/.aide"))],
			[
				"a file renamed",
				async () => realFs.rename(join(root, "plans/mod/a/b/.aide"), join(root, "plans/mod/a/b/intent.aide")),
			],
			["a folder added", async () => realFs.mkdir(join(root, "plans/mod/extra"))],
		])("%s: changed, with everything as it was", async (_name, change) => {
			await plant();
			const listing = await listed();
			await change();
			const before = await snapshot();

			expect(await remove({ listing })).toEqual({ kind: "changed" });

			expect(await snapshot()).toEqual(before);
			expect(await asideFolders()).toEqual([]);
		});
	});

	describe("the first rename", () => {
		it("failing for every try: failed with nothing moved and nothing left over", async () => {
			await plant();
			const listing = await listed();
			const before = await snapshot();
			const fault = failWhen((call) => call.op === "rename", "busy");
			fault.error = Object.assign(new Error("busy"), { code: "EBUSY" });

			const result = await remove({ listing });

			expect(fault.hit).toBe(true);
			expect(result).toEqual({ kind: "failed", error: "busy", leftovers: [] });
			expect(active().counts.rename).toBe(4);
			expect(await snapshot()).toEqual(before);
		});

		it("EBUSY twice, then success: removed", async () => {
			await plant();
			const listing = await listed();
			const fault = failWhen((call) => call.op === "rename" && call.n <= 2);
			fault.error = Object.assign(new Error("busy"), { code: "EBUSY" });

			expect(await remove({ listing })).toEqual({ kind: "removed", workLeft: null });

			expect(fault.hit).toBe(true);
			expect(active().counts.rename).toBe(CLEAN_RUN.rename + 2);
			expect(await realFs.readdir(join(root, "plans"))).toEqual(["keep.txt", "sibling"]);
		});
	});

	describe("each call of a clean run failing in turn", () => {
		const cases = (Object.keys(CLEAN_RUN) as (keyof typeof CLEAN_RUN)[]).flatMap((op) =>
			Array.from({ length: CLEAN_RUN[op] }, (_unused, index) => [op, index + 1] as const),
		);

		it.each(cases)("%s call %i: never removed while a spec remains, no byte lost, and with nothing left over the tree is as it was", async (op, n) => {
			await plant();
			const listing = await listed();
			const before = await snapshot();
			const fault = failAt(op, n);

			const result = await remove({ listing });

			expect(fault.hit).toBe(true);
			if (result.kind === "removed") {
				// Only clearing the copies is allowed to fail after the specs are gone.
				expect(result.workLeft).not.toBeNull();
				const after = await snapshot();
				for (const rel of SPECS) expect(after.has(rel)).toBe(false);
				expect([...after.keys()].filter((rel) => rel.startsWith("plans/mod"))).toEqual([]);
				return;
			}
			expect(result.kind).toBe("failed");
			await expectNothingLost(result);
			if (leftoversOf(result).length === 0) expect(await snapshot()).toEqual(before);
		});

		it("an unlink fails and then every put-back rename and mkdir fails: every byte is still on disk and every spec is named", async () => {
			await plant();
			const listing = await listed();
			const first = failAt("unlink", 3);
			const second = failWhen((call) => (call.op === "rename" || call.op === "mkdir") && first.hit);

			const result = await remove({ listing });

			expect(first.hit).toBe(true);
			expect(second.hit).toBe(true);
			expect(result.kind).toBe("failed");
			await expectNothingLost(result);
			const report = leftoversOf(result).join("\n");
			for (const [index, rel] of SPECS.entries()) {
				const places = ["held", "copies"].map((folder) => join(workAbs(), folder, String(index)));
				expect(places.some((place) => report.includes(place)), rel).toBe(true);
			}
		});
	});

	describe("an unlisted file appearing in a nested folder", () => {
		const depths = [
			["the folder itself", "plans/mod"],
			["a child", "plans/mod/a"],
			["a great-grandchild", "plans/mod/a/b/c"],
		] as const;
		const unlisted = [
			["a code file", "extra.ts", "export const x = 1;\n"],
			["a plan.aide", "plan.aide", "---\nstatus: approved\n---\n"],
			["an empty file", "blank", ""],
		] as const;
		const points = [
			["before the recheck", () => ({ phase: "after" as const, match: nth("rename", 1) }), "changed"],
			["after the recheck", () => ({ phase: "before" as const, match: nth("rename", 2) }), "changed"],
			["after the files are held", () => ({ phase: "before" as const, match: nth("rmdir", 1) }), "failed"],
		] as const;

		/** Writes the unlisted file into the set-aside copy of `folder`. */
		async function plantUnlisted(folder: string, name: string, content: string): Promise<void> {
			await realFs.writeFile(join(active().folderAbs ?? "", folder.slice("plans/mod".length), name), content);
		}

		describe.each(depths)("in %s", (_depth, folder) => {
			describe.each(points)("%s", (_point, where, expected) => {
				it.each(unlisted)("%s: nothing lost", async (_kind, name, content) => {
					await plant();
					const listing = await listed();
					const before = await snapshot();
					const { phase, match } = where();
					const planted = hookAt(phase, match, () => plantUnlisted(folder, name, content));

					const result = await remove({ listing });

					expect(planted.ran).toBe(true);
					expect(result.kind).toBe(expected);
					expect(leftoversOf(result)).toEqual([]);
					const after = await snapshot();
					expect(after.get(`${folder}/${name}`)).toBe(Buffer.from(content).toString("base64"));
					after.delete(`${folder}/${name}`);
					expect(after).toEqual(before);
					expect(await asideFolders()).toEqual([]);
				});
			});

			it.each(unlisted)("%s planted in the held folder: nothing lost, left in place with its work folder named", async (_kind, name, content) => {
				await plant();
				const listing = await listed();
				const before = await snapshot();
				const planted = hookAt("before", nth("rmdir", 1), () =>
					realFs.writeFile(join(workAbs(), "held", `${name}-${folder.length}`), content),
				);

				const result = await remove({ listing });

				expect(planted.ran).toBe(true);
				expect(result.kind).toBe("failed");
				expect(leftoversOf(result).join("\n")).toContain(workAbs());
				const after = await snapshot();
				for (const [rel, bytes] of before) expect(after.get(rel), rel).toBe(bytes);
				const work = (await asideFolders())[0] ?? "";
				expect(after.get(`plans/${work}/held/${name}-${folder.length}`)).toBe(Buffer.from(content).toString("base64"));
			});
		});
	});

	describe("a listed spec changed after the set-aside", () => {
		type Kind = "edited" | "flipped" | "replaced";
		const kinds: Kind[] = ["edited", "flipped", "replaced"];

		/** Where the edit lands: the point in the run, the spec (an index into SPECS), and whether the file is still in the module or already held. */
		const points = [
			["after the set-aside", "after", nth("rename", 1), 0, "aside"],
			["before its hold", "before", nth("rename", 2), 0, "aside"],
			["after its hold", "after", nth("rename", 2), 0, "held"],
			["before the folders go", "before", nth("rmdir", 1), 0, "held"],
			["before the first unlink", "after", (call: Call) => call.op === "rmdir" && call.path === active().folderAbs, 0, "held"],
			["before the second unlink, editing the last file", "after", nth("unlink", 1), 3, "held"],
		] as const;

		function apply(kind: Kind, original: string): string {
			return kind === "edited" ? `${original}edited\n` : original.replace("proposed", "approved");
		}

		it.each(
			points.flatMap(([name, phase, match, index, where]) =>
				kinds
					.filter((kind) => !(kind === "replaced" && name === "after the set-aside"))
					.map((kind) => [name, kind, phase, match, index, where] as const),
			),
		)(
			"%s, %s: changed or failed, never removed, the edit at the spec's own path and nothing else lost",
			async (_name, kind, phase, match, index, where) => {
				await plant();
				const listing = await listed();
				const before = await snapshot();
				const rel = SPECS[index] as string;
				const original = specBytes(rel);
				const inos = new Map<string, bigint>();
				for (const spec of SPECS) inos.set(spec, await inoOf(spec));
				const target = (): string =>
					where === "aside"
						? join(active().folderAbs ?? "", rel.slice("plans/mod/".length))
						: join(workAbs(), "held", String(index));
				const edit = hookAt(phase, match, async () => {
					if (kind === "replaced") {
						// The replacement is made while the original is still there and then renamed over it, so its
						// identity differs on every filesystem (a delete then create lets ext4 and overlayfs reuse the inode).
						await realFs.writeFile(`${target()}.new`, original);
						await realFs.rename(`${target()}.new`, target());
					} else await realFs.writeFile(target(), apply(kind, original));
				});

				const result = await remove({ listing });

				expect(edit.ran).toBe(true);
				expect(["changed", "failed"]).toContain(result.kind);
				const after = await snapshot();
				if (kind === "replaced") {
					await expectNothingLost(result);
				} else {
					expect(after.get(rel)).toBe(base64(apply(kind, original)));
					const expected = new Map(before);
					expected.set(rel, base64(apply(kind, original)));
					expect(leftoversOf(result)).toEqual([]);
					expect(after).toEqual(expected);
				}
				// The held file put back is the very file, except those already unlinked (put back from their copies) or replaced.
				const keepsIno = index === 3 ? [SPECS[3] as string] : SPECS;
				for (const spec of keepsIno) {
					if (kind === "replaced" && spec === rel) continue;
					expect(await inoOf(spec), spec).toBe(inos.get(spec));
				}
			},
		);

		// A filesystem that hands a freed identity to the next file (ext4, overlayfs) cannot tell a delete and re-create
		// from the original when the bytes are the same. These two pin what holds on every filesystem, whatever it does.
		it.each(points)(
			"%s: a spec rewritten in place with its own bytes keeps its identity and bytes, so the removal goes on and is removed",
			async (_name, phase, match, index, where) => {
				await plant();
				const listing = await listed();
				const before = await snapshot();
				const rel = SPECS[index] as string;
				const target = (): string =>
					where === "aside"
						? join(active().folderAbs ?? "", rel.slice("plans/mod/".length))
						: join(workAbs(), "held", String(index));
				const edit = hookAt(phase, match, async () => {
					const bytes = await realFs.readFile(target());
					await realFs.writeFile(target(), bytes);
				});

				const result = await remove({ listing });

				expect(edit.ran).toBe(true);
				expect(result).toEqual({ kind: "removed", workLeft: null });
				expect(await snapshot()).toEqual(without(before, "plans/mod"));
			},
		);

		it.each(points)(
			"%s: a spec deleted and created again with other bytes is never removed, the new bytes stay on disk and nothing else is lost",
			async (_name, phase, match, index, where) => {
				await plant();
				const listing = await listed();
				const rel = SPECS[index] as string;
				const other = `${PROPOSED}other bytes for ${rel}\n`;
				const target = (): string =>
					where === "aside"
						? join(active().folderAbs ?? "", rel.slice("plans/mod/".length))
						: join(workAbs(), "held", String(index));
				const edit = hookAt(phase, match, async () => {
					await realFs.rm(target());
					await realFs.writeFile(target(), other);
				});

				const result = await remove({ listing });

				expect(edit.ran).toBe(true);
				expect(["changed", "failed"]).toContain(result.kind);
				const found = new Set([...(await snapshot()).values()]);
				expect(found.has(base64(other))).toBe(true);
				for (const spec of SPECS) if (spec !== rel) expect(found.has(base64(specBytes(spec))), spec).toBe(true);
			},
		);
	});

	describe("a folder swapped for a link", () => {
		/** Copies the module to a place outside it and returns the copy's folder and its snapshot. */
		async function outsideCopy(): Promise<{ copy: string; snap: Map<string, string | null> }> {
			const copy = join(root, "outside", "mod");
			await realFs.mkdir(dirname(copy), { recursive: true });
			await realFs.cp(join(root, "plans/mod"), copy, { recursive: true });
			return { copy, snap: await snapshotOf(join(root, "outside")) };
		}

		it("the module swapped for a junction to a byte-identical outside copy before the first rename: changed, the outside copy untouched", async () => {
			await plant();
			const listing = await listed();
			const { copy, snap } = await outsideCopy();
			const swap = hookAt("after", nth("mkdir", 3), () => swapForLink(listing.abs, copy));

			const result = await remove({ listing });

			expect(swap.ran).toBe(true);
			expect(result.kind).toBe("changed");
			expect(await snapshotOf(join(root, "outside"))).toEqual(snap);
			expect((await snapshot()).get("plans/mod")).toMatch(/^link:/);
			expect(active().counts.rename).toBe(0);
			expect(await asideFolders()).toEqual([]);
		});

		it.each([
			["after the recheck", "before", nth("rename", 2)],
			["between two holds", "after", nth("rename", 2)],
		] as const)("a child folder swapped %s: changed, the outside copy untouched, no spec lost", async (_name, phase, match) => {
			await plant();
			const listing = await listed();
			const { copy, snap } = await outsideCopy();
			const swap = hookAt(phase, match, () => swapForLink(join(active().folderAbs ?? "", "a"), join(copy, "a")));

			const result = await remove({ listing });

			expect(swap.ran).toBe(true);
			expect(["changed", "failed"]).toContain(result.kind);
			expect(await snapshotOf(join(root, "outside"))).toEqual(snap);
			expect(await realFs.readFile(join(root, "plans/mod/.aide"), "utf8")).toBe(specBytes("plans/mod/.aide"));
			// The folder that was swapped away is still on disk with its spec.
			expect(await realFs.readFile(join(root, "away", String(aways), ".aide"), "utf8")).toBe(specBytes("plans/mod/a/.aide"));
		});

		it("a child folder swapped before its rmdir: failed, the outside copy untouched, the held spec is named", async () => {
			await plant();
			const listing = await listed();
			const { copy, snap } = await outsideCopy();
			const swap = hookAt("after", nth("rmdir", 2), () => swapForLink(join(active().folderAbs ?? "", "a/b/c"), join(copy, "a/b/c")));

			const result = await remove({ listing });

			expect(swap.ran).toBe(true);
			expect(result.kind).toBe("failed");
			expect(await snapshotOf(join(root, "outside"))).toEqual(snap);
			const held = join(workAbs(), "held", "3");
			expect(leftoversOf(result).join("\n")).toContain(held);
			expect(await realFs.readFile(held, "utf8")).toBe(specBytes("plans/mod/a/b/c/.aide"));
		});

		it("a child folder swapped during put-back: the outside copy untouched, every spec still on disk and named", async () => {
			await plant();
			const listing = await listed();
			const { copy, snap } = await outsideCopy();
			failAt("unlink", 3);
			// Put-back's first rename puts the module's own spec back; the folder is swapped right after it.
			const swap = hookAt("after", nth("rename", CLEAN_RUN.rename + 1), () =>
				swapForLink(join(active().folderAbs ?? "", "a"), join(copy, "a")),
			);

			const result = await remove({ listing });

			expect(swap.ran).toBe(true);
			expect(result.kind).toBe("failed");
			expect(await snapshotOf(join(root, "outside"))).toEqual(snap);
			const report = leftoversOf(result).join("\n");
			for (const index of [1, 2, 3]) {
				const place = await realFs
					.access(join(workAbs(), "held", String(index)))
					.then(() => join(workAbs(), "held", String(index)))
					.catch(() => join(workAbs(), "copies", String(index)));
				expect(report, `spec ${index}`).toContain(place);
				expect(await realFs.readFile(place, "utf8")).toBe(specBytes(SPECS[index] as string));
			}
		});
	});

	describe("names that are taken", () => {
		it("a file planted at the work folder's name: failed with nothing moved, the file keeps its bytes", async () => {
			await plant();
			const listing = await listed();
			const before = await snapshot();
			let planted = "";
			const plantFile = hookAt("before", nth("mkdir", 1), async (call) => {
				planted = call.path;
				await realFs.writeFile(call.path, "mine");
			});

			const result = await remove({ listing });

			expect(plantFile.ran).toBe(true);
			expect(result.kind).toBe("failed");
			expect(leftoversOf(result)).toEqual([]);
			expect(await realFs.readFile(planted, "utf8")).toBe("mine");
			const after = await snapshot();
			after.delete(`plans/${planted.split(/[\\/]/).at(-1)}`);
			expect(after).toEqual(before);
		});

		it("a file planted at the module's own path before the rename back: kept, and the report names both places", async () => {
			await plant();
			const listing = await listed();
			failAt("unlink", 2);
			const plantFile = hookAt("after", nth("rename", CLEAN_RUN.rename + SPECS.length), () =>
				realFs.writeFile(listing.abs, "mine"),
			);

			const result = await remove({ listing });

			expect(plantFile.ran).toBe(true);
			expect(result.kind).toBe("failed");
			expect(await realFs.readFile(listing.abs, "utf8")).toBe("mine");
			const report = leftoversOf(result).join("\n");
			expect(report).toContain(listing.abs);
			expect(report).toContain(active().folderAbs);
			for (const rel of SPECS) {
				const inside = join(active().folderAbs ?? "", ...rel.slice("plans/mod/".length).split("/"));
				expect(await realFs.readFile(inside, "utf8")).toBe(specBytes(rel));
			}
		});

		it("a file planted at a spec's own path before it goes back: kept, the held spec stays where the report says", async () => {
			await plant();
			const listing = await listed();
			failAt("unlink", 2);
			const plantFile = hookAt("after", nth("rename", CLEAN_RUN.rename + 1), () =>
				realFs.writeFile(join(active().folderAbs ?? "", "a/.aide"), "mine"),
			);

			const result = await remove({ listing });

			expect(plantFile.ran).toBe(true);
			expect(result.kind).toBe("failed");
			expect(await realFs.readFile(join(root, "plans/mod/a/.aide"), "utf8")).toBe("mine");
			const held = join(workAbs(), "held", "1");
			expect(leftoversOf(result).join("\n")).toContain(held);
			expect(await realFs.readFile(held, "utf8")).toBe(specBytes("plans/mod/a/.aide"));
			await expectNothingLost(result);
		});
	});

	it("a failed rename back names the set-aside folder and every spec is still in it", async () => {
		await plant();
		const listing = await listed();
		failAt("unlink", 3);
		const refuse = failWhen((call) => call.op === "rename" && call.to === listing.abs, "rename back refused");

		const result = await remove({ listing });

		expect(refuse.hit).toBe(true);
		expect(result.kind).toBe("failed");
		if (result.kind !== "failed") return;
		expect(result.error).toBe("unlink refused");
		expect(result.leftovers).toHaveLength(1);
		expect(result.leftovers[0]).toContain(active().folderAbs);
		for (const rel of SPECS) {
			const inside = join(active().folderAbs ?? "", ...rel.slice("plans/mod/".length).split("/"));
			expect(await realFs.readFile(inside, "utf8")).toBe(specBytes(rel));
		}
	});
});

/** Runs `run` at the first `lstat` after `n - 1` mutating calls have finished: before the code's checks for the nth call. */
function beforeCall(n: number, run: Hook["run"]): Hook {
	return hookAt("before", (call) => call.op === "lstat" && active().mutations === n - 1, run);
}

/** Runs `run` at the first `lstat` after the mutating call `match` describes finished. */
function afterMutation(match: (mutation: Call) => boolean, run: Hook["run"]): Hook {
	return hookAt("before", (call) => call.op === "lstat" && active().lastMutation !== null && match(active().lastMutation as Call), run);
}

type Result = Awaited<ReturnType<typeof remove>>;

/** What the result tells the user about leftovers: the failure and its lines, or the work folder a removal left. */
function reportOf(result: Result): string {
	if (result.kind === "failed") return `${result.error}\n${result.leftovers.join("\n")}`;
	if (result.kind === "removed") return result.workLeft ?? "";
	return "";
}

/** A folder outside the module holding the named files (default `0` to `3` and `.aide`) with bytes of their own. */
async function makeOutside(names: string[] = ["0", "1", "2", "3", ".aide"]): Promise<{ dir: string; state: Map<string, string> }> {
	const dir = join(root, "outside-swap");
	await realFs.mkdir(dir, { recursive: true });
	for (const name of names) await realFs.writeFile(join(dir, name), `outside ${name}\n`);
	return { dir, state: await outsideState(dir) };
}

/** Every name under `dir` with its identity and, for a file, its bytes: names, bytes and identities all count. */
async function outsideState(dir: string): Promise<Map<string, string>> {
	const seen = new Map<string, string>();
	async function walk(folder: string, prefix: string): Promise<void> {
		for (const dirent of await realFs.readdir(folder, { withFileTypes: true })) {
			const rel = prefix === "" ? dirent.name : `${prefix}/${dirent.name}`;
			const abs = join(folder, dirent.name);
			const { ino } = await realFs.lstat(abs, { bigint: true });
			if (dirent.isDirectory()) {
				seen.set(rel, `folder:${ino}`);
				await walk(abs, rel);
			} else seen.set(rel, `${ino}:${(await realFs.readFile(abs)).toString("base64")}`);
		}
	}
	await walk(dir, "");
	return seen;
}

/** Every listed spec's bytes are on disk somewhere under the test's root, wherever the folder holding them was moved to. */
async function expectBytesOnDisk(): Promise<void> {
	const found = new Set([...(await snapshot()).values()]);
	for (const rel of SPECS) expect(found.has(base64(specBytes(rel))), `${rel} has no bytes on disk`).toBe(true);
}

/** Puts a swapped folder back: the link goes, the folder `swapForLink` moved away returns. */
async function swapAndBack(path: string, outside: string): Promise<void> {
	await swapForLink(path, outside);
	// A symlink goes with `unlink` (`rmdir` of one is ENOTDIR on POSIX); a Windows junction goes with `rmdir`.
	await realFs.unlink(path).catch(() => realFs.rmdir(path));
	await realFs.rename(join(root, "away", String(aways)), path);
}

/** The mutating calls of one clean run, in order: the windows of the table below are indexes into this list. */
const CLEAN_ORDER: Op[] = [
	"mkdir",
	"mkdir",
	"mkdir",
	"rename",
	...Array.from({ length: 4 }, () => ["rename", "writeFile"] as Op[]).flat(),
	...Array.from({ length: 6 }, () => "rmdir" as Op),
	...Array.from({ length: 8 }, () => "unlink" as Op),
	"rmdir",
	"rmdir",
	"rmdir",
];

describe("the work folder is checked before every call inside it", () => {
	it("a clean run makes its mutating calls in this order: the numbering of the table below", async () => {
		await plant();
		await remove({ listing: await listed() });

		expect(active().log).toEqual(CLEAN_ORDER);
	});

	describe("a work subfolder swapped for a junction before each call of a clean run", () => {
		/** The first and last call (1-based) with the folder there to be swapped: held from its mkdir to its rmdir, and so on. */
		const windows = { held: [3, 28], copies: [4, 27], folder: [5, 18] } as const;
		const cases = (Object.keys(windows) as (keyof typeof windows)[]).flatMap((target) =>
			Array.from({ length: windows[target][1] - windows[target][0] + 1 }, (_unused, index) => [target, windows[target][0] + index] as const),
		);

		it.each(cases)(
			"%s before call %i: the outside folder never changes, no spec's bytes are lost and the report names the work folder",
			async (target, call) => {
				await plant();
				const listing = await listed();
				const outside = await makeOutside();
				const swap = beforeCall(call, () => swapForLink(join(workAbs(), target), outside.dir));

				const result = await remove({ listing });

				expect(swap.ran).toBe(true);
				expect(await outsideState(outside.dir)).toEqual(outside.state);
				expect(reportOf(result)).toContain(workAbs());
				// Once every held file is unlinked the removal is finished: no spec is meant to remain, and the work folder is what is left.
				if (result.kind === "removed") expect(result.workLeft).toBe(workAbs());
				else await expectBytesOnDisk();
			},
		);
	});

	describe("copies swapped while the work folder is cleared", () => {
		it("after a finished removal: removed, the work folder named as left, the outside folder unchanged", async () => {
			await plant();
			const listing = await listed();
			const outside = await makeOutside();
			const swap = afterMutation(nth("unlink", 4), () => swapForLink(join(workAbs(), "copies"), outside.dir));

			const result = await remove({ listing });

			expect(swap.ran).toBe(true);
			expect(result).toEqual({ kind: "removed", workLeft: workAbs() });
			expect(await outsideState(outside.dir)).toEqual(outside.state);
			for (const rel of SPECS) expect((await snapshot()).has(rel)).toBe(false);
		});

		it("after a put-back: failed, naming the work folder, every spec back at its own path and the outside folder unchanged", async () => {
			await plant();
			const listing = await listed();
			const before = await snapshot();
			const outside = await makeOutside();
			failAt("unlink", 3);
			const swap = afterMutation(
				(mutation) => mutation.op === "rename" && mutation.to === listing.abs,
				() => swapForLink(join(workAbs(), "copies"), outside.dir),
			);

			const result = await remove({ listing });

			expect(swap.ran).toBe(true);
			expect(result.kind).toBe("failed");
			expect(reportOf(result)).toContain(workAbs());
			expect(await outsideState(outside.dir)).toEqual(outside.state);
			const after = await snapshot();
			for (const rel of SPECS) expect(after.get(rel), rel).toBe(before.get(rel));
		});

		it("a copy replaced by another file with the same bytes is not deleted", async () => {
			await plant();
			const listing = await listed();
			const replaced = afterMutation(nth("unlink", 4), async () => {
				const copy = join(workAbs(), "copies", "0");
				await realFs.writeFile(`${copy}.new`, specBytes(SPECS[0] as string));
				await realFs.rename(`${copy}.new`, copy);
			});

			const result = await remove({ listing });

			expect(replaced.ran).toBe(true);
			expect(result).toEqual({ kind: "removed", workLeft: workAbs() });
			expect(await realFs.readFile(join(workAbs(), "copies", "0"), "utf8")).toBe(specBytes(SPECS[0] as string));
		});
	});

	describe("the work folder itself swapped", () => {
		it("during the hold: failed, naming it, the outside folder unchanged and every spec on disk", async () => {
			await plant();
			const listing = await listed();
			const outside = await makeOutside();
			const swap = beforeCall(9, () => swapForLink(workAbs(), outside.dir));

			const result = await remove({ listing });

			expect(swap.ran).toBe(true);
			expect(result.kind).toBe("failed");
			expect(reportOf(result)).toContain(workAbs());
			expect(await outsideState(outside.dir)).toEqual(outside.state);
			await expectBytesOnDisk();
		});

		it("while the work folder is cleared: removed with it named as left, the outside folder unchanged", async () => {
			await plant();
			const listing = await listed();
			const outside = await makeOutside();
			const swap = beforeCall(24, () => swapForLink(workAbs(), outside.dir));

			const result = await remove({ listing });

			expect(swap.ran).toBe(true);
			expect(result).toEqual({ kind: "removed", workLeft: workAbs() });
			expect(await outsideState(outside.dir)).toEqual(outside.state);
		});

		it("before `held` is made: failed with nothing made inside the outside folder and the module untouched", async () => {
			await plant();
			const listing = await listed();
			const outside = await makeOutside();
			const before = await snapshot();
			const swap = beforeCall(2, () => swapForLink(workAbs(), outside.dir));

			const result = await remove({ listing });

			expect(swap.ran).toBe(true);
			expect(result.kind).toBe("failed");
			expect(reportOf(result)).toContain(workAbs());
			expect(await outsideState(outside.dir)).toEqual(outside.state);
			const after = await snapshot();
			for (const [rel, bytes] of before) if (rel.startsWith("plans/")) expect(after.get(rel), rel).toBe(bytes);
			expect(active().counts.rename).toBe(0);
		});
	});

	describe("swapped and swapped back between two calls", () => {
		it.each(["held", "copies", "folder"] as const)("%s: the call finishes as if nothing happened", async (target) => {
			await plant();
			const listing = await listed();
			const outside = await makeOutside();
			const before = await snapshot();
			const swap = beforeCall(10, () => swapAndBack(join(workAbs(), target), outside.dir));

			const result = await remove({ listing });

			expect(swap.ran).toBe(true);
			expect(result).toEqual({ kind: "removed", workLeft: null });
			expect(await outsideState(outside.dir)).toEqual(outside.state);
			const after = await snapshot();
			after.delete("away");
			expect(after).toEqual(without(before, "plans/mod"));
		});
	});

	/** One test per window that stays open: the swap or write lands exactly after the checks, and what is reported is pinned. */
	describe("the windows that stay open, planted exactly there", () => {
		it.each([
			["edited", (text: string) => `${text}edited\n`],
			["flipped to approved", (text: string) => text.replace("proposed", "approved")],
		] as const)("a held spec %s between its last read and its unlink is lost with it and the result is removed", async (_name, change) => {
			await plant();
			const listing = await listed();
			const before = await snapshot();
			const edit = hookAt("before", nth("unlink", 1), async () => {
				const held = join(workAbs(), "held", "0");
				await realFs.writeFile(held, change(await realFs.readFile(held, "utf8")));
			});

			expect(await remove({ listing })).toEqual({ kind: "removed", workLeft: null });

			expect(edit.ran).toBe(true);
			expect(await snapshot()).toEqual(without(before, "plans/mod"));
		});

		it("a write through a handle still open at the unlink is lost with the file and the result is removed", async () => {
			await plant();
			const listing = await listed();
			const before = await snapshot();
			let handle: Awaited<ReturnType<typeof realFs.open>> | null = null;
			const opened = hookAt("before", nth("unlink", 1), async () => {
				handle = await realFs.open(join(workAbs(), "held", "0"), "r+");
			});
			const written = hookAt("after", nth("unlink", 1), async () => {
				await (handle as Awaited<ReturnType<typeof realFs.open>>).write("late edit\n");
				await (handle as Awaited<ReturnType<typeof realFs.open>>).close();
			});

			expect(await remove({ listing })).toEqual({ kind: "removed", workLeft: null });

			expect(opened.ran).toBe(true);
			expect(written.ran).toBe(true);
			expect(await snapshot()).toEqual(without(before, "plans/mod"));
		});

		it("`held` swapped between its check and the unlink: the unlink takes the one same-named outside entry, the next check stops it and the report names the work folder", async () => {
			await plant();
			const listing = await listed();
			const outside = await makeOutside();
			const swap = hookAt("before", nth("unlink", 1), () => swapForLink(join(workAbs(), "held"), outside.dir));

			const result = await remove({ listing });

			expect(swap.ran).toBe(true);
			const now = await outsideState(outside.dir);
			expect(now.has("0")).toBe(false);
			for (const name of ["1", "2", "3", ".aide"]) expect(now.get(name), name).toBe(outside.state.get(name));
			expect(result.kind).toBe("failed");
			expect(reportOf(result)).toContain(workAbs());
			await expectBytesOnDisk();
		});

		it("`copies` swapped between its check and the copy write: the write adds one entry outside, the next check stops it and the report names the work folder", async () => {
			await plant();
			const listing = await listed();
			const outside = await makeOutside(["1"]);
			const swap = hookAt("before", nth("writeFile", 1), () => swapForLink(join(workAbs(), "copies"), outside.dir));

			const result = await remove({ listing });

			expect(swap.ran).toBe(true);
			const now = await outsideState(outside.dir);
			expect([...now.keys()].sort()).toEqual(["0", "1"]);
			expect(now.get("1")).toBe(outside.state.get("1"));
			expect(now.get("0")?.split(":")[1]).toBe(base64(specBytes(SPECS[0] as string)));
			expect(result.kind).toBe("failed");
			expect(reportOf(result)).toContain(workAbs());
			await expectBytesOnDisk();
		});

		it("`held` swapped between its check and a hold's rename, outside folder without that name: the rename brings the spec in, the next check stops it and the file is named, never moved or deleted", async () => {
			await plant();
			const listing = await listed();
			const outside = await makeOutside(["1"]);
			const swap = hookAt("before", nth("rename", 2), () => swapForLink(join(workAbs(), "held"), outside.dir));

			const result = await remove({ listing });

			expect(swap.ran).toBe(true);
			expect([...(await outsideState(outside.dir)).keys()].sort()).toEqual(["0", "1"]);
			expect(await realFs.readFile(join(outside.dir, "0"), "utf8")).toBe(specBytes(SPECS[0] as string));
			expect(result.kind).toBe("failed");
			expect(reportOf(result)).toContain(`A file that was not listed is at ${join(workAbs(), "held", "0")}.`);
			expect(reportOf(result)).toContain(workAbs());
		});

		it.runIf(process.platform === "win32")(
			"`held` swapped between its check and a hold's rename, outside folder with that name: the rename replaces it and the report names the work folder",
			async () => {
				await plant();
				const listing = await listed();
				const outside = await makeOutside();
				const swap = hookAt("before", nth("rename", 2), () => swapForLink(join(workAbs(), "held"), outside.dir));

				const result = await remove({ listing });

				expect(swap.ran).toBe(true);
				expect(await realFs.readFile(join(outside.dir, "0"), "utf8")).toBe(specBytes(SPECS[0] as string));
				expect(result.kind).toBe("failed");
				expect(reportOf(result)).toContain(workAbs());
			},
		);

		it("a folder inside the module swapped between its check and the rmdir of its child: the rmdir takes one outside folder and the next check stops it", async () => {
			await plant();
			const listing = await listed();
			const outside = await makeOutside([]);
			await realFs.mkdir(join(outside.dir, "c"));
			const state = await outsideState(outside.dir);
			const swap = hookAt("before", nth("rmdir", 3), () => swapForLink(join(active().folderAbs ?? "", "a/b"), outside.dir));

			const result = await remove({ listing });

			expect(swap.ran).toBe(true);
			expect(state.has("c")).toBe(true);
			expect((await outsideState(outside.dir)).has("c")).toBe(false);
			expect(result.kind).toBe("failed");
			expect(reportOf(result)).toContain(workAbs());
			await expectBytesOnDisk();
		});

		it.runIf(process.platform === "win32")(
			"a file planted between the free check and the hold's rename is replaced, and the removal goes on",
			async () => {
				await plant();
				const listing = await listed();
				const before = await snapshot();
				const planted = hookAt("before", nth("rename", 2), () => realFs.writeFile(join(workAbs(), "held", "0"), "mine"));

				expect(await remove({ listing })).toEqual({ kind: "removed", workLeft: null });

				expect(planted.ran).toBe(true);
				expect(await snapshot()).toEqual(without(before, "plans/mod"));
			},
		);

		it.runIf(process.platform === "win32")(
			"a file planted between the free check and the put-back rename is replaced by the spec, which is back at its own path",
			async () => {
				await plant();
				const listing = await listed();
				failAt("unlink", 3);
				const planted = hookAt("before", nth("rename", CLEAN_RUN.rename + 1), () =>
					realFs.writeFile(join(active().folderAbs ?? "", ".aide"), "mine"),
				);

				const result = await remove({ listing });

				expect(planted.ran).toBe(true);
				expect(result).toEqual({ kind: "failed", error: "unlink refused", leftovers: [] });
				expect(await realFs.readFile(join(root, "plans/mod/.aide"), "utf8")).toBe(specBytes(SPECS[0] as string));
			},
		);

		it.runIf(process.platform === "win32")(
			"a file planted between the free check and the rename back is replaced by the folder, which is back under its own name",
			async () => {
				await plant();
				const listing = await listed();
				failAt("unlink", 3);
				const planted = hookAt("before", (call) => call.op === "rename" && call.to === listing.abs, () =>
					realFs.writeFile(listing.abs, "mine"),
				);

				const result = await remove({ listing });

				expect(planted.ran).toBe(true);
				expect(result).toEqual({ kind: "failed", error: "unlink refused", leftovers: [] });
				for (const rel of SPECS) expect(await realFs.readFile(join(root, rel), "utf8")).toBe(specBytes(rel));
			},
		);
	});
});
