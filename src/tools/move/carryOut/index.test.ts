import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { mkdtemp, mkdir, writeFile, readFile, readdir, realpath, rm, stat, open } from "node:fs/promises";
import { dirname, join } from "node:path";
import { tmpdir } from "node:os";

vi.setConfig({ testTimeout: 30_000 });

vi.mock("node:fs/promises", async (importOriginal) => {
	const actual = await importOriginal<typeof import("node:fs/promises")>();
	return {
		...actual,
		rename: vi.fn(actual.rename),
		writeFile: vi.fn(actual.writeFile),
		mkdir: vi.fn(actual.mkdir),
		rmdir: vi.fn(actual.rmdir),
		unlink: vi.fn(actual.unlink),
	};
});

import * as fsp from "node:fs/promises";
import prepare from "../prepare/index.js";
import type { MovePlan } from "../types/index.js";
import carryOut from "./index.js";

const realFs = await vi.importActual<typeof import("node:fs/promises")>("node:fs/promises");
const rename = vi.mocked(fsp.rename);
const writeFileMock = vi.mocked(fsp.writeFile);
const mkdirMock = vi.mocked(fsp.mkdir);
const rmdirMock = vi.mocked(fsp.rmdir);
const unlinkMock = vi.mocked(fsp.unlink);

const PROPOSED = "---\napproval: proposed\n---\n\nbody\n";
const APPROVED = "---\nscope: plans/mod\nalignment: aligned\napproval: approved\n---\n\nbody\n";

let root: string;

beforeEach(async () => {
	for (const mock of [rename, writeFileMock, mkdirMock, rmdirMock, unlinkMock]) mock.mockReset();
	rename.mockImplementation(realFs.rename);
	writeFileMock.mockImplementation(realFs.writeFile);
	mkdirMock.mockImplementation(realFs.mkdir);
	rmdirMock.mockImplementation(realFs.rmdir);
	unlinkMock.mockImplementation(realFs.unlink);
	root = await realpath(await mkdtemp(join(tmpdir(), "aide-move-carry-")));
});

afterEach(async () => {
	await rm(root, { recursive: true, force: true });
});

async function put(rel: string, content = PROPOSED): Promise<void> {
	const abs = join(root, rel);
	await realFs.mkdir(dirname(abs), { recursive: true });
	await realFs.writeFile(abs, content);
}

/** The project around a planned module: a root spec, the parent's spec and the module with two child specs and an empty folder. */
async function project(): Promise<void> {
	await put(".aide/intent.aide");
	await put("plans/.aide");
	await put("plans/mod/.aide", APPROVED);
	await put("plans/mod/a/.aide");
	await realFs.mkdir(join(root, "plans", "mod", "e"));
}

/** Every path under the root with its bytes (folders as null). */
async function snapshot(): Promise<Record<string, string | null>> {
	const seen: Record<string, string | null> = {};
	async function walk(dir: string, prefix: string): Promise<void> {
		for (const dirent of await realFs.readdir(dir, { withFileTypes: true })) {
			const rel = prefix === "" ? dirent.name : `${prefix}/${dirent.name}`;
			if (dirent.isDirectory()) {
				seen[rel] = null;
				await walk(join(dir, dirent.name), rel);
			} else seen[rel] = (await readFile(join(dir, dirent.name))).toString("base64");
		}
	}
	await walk(root, "");
	return Object.fromEntries(Object.entries(seen).sort(([a], [b]) => a.localeCompare(b)));
}

async function planOf(from: string, to: string): Promise<MovePlan> {
	const result = await prepare({ root, from, to });
	if (result.kind !== "ready") throw new Error(`expected ready, got ${JSON.stringify(result.refusal)}`);
	return result.plan;
}

/** Whether the temp disk treats `a` and `A` as one name. */
async function isCaseInsensitive(): Promise<boolean> {
	const probe = await realpath(await mkdtemp(join(tmpdir(), "aide-move-case-")));
	try {
		await realFs.writeFile(join(probe, "a"), "x");
		return await realFs.access(join(probe, "A")).then(
			() => true,
			() => false,
		);
	} finally {
		await rm(probe, { recursive: true, force: true });
	}
}
const caseInsensitive = await isCaseInsensitive();

function denied(code: string): Error {
	return Object.assign(new Error(`${code}: simulated`), { code });
}

describe("carryOut: a move that completes", () => {
	it("moves a folder, edits its specs and leaves no staging folder", async () => {
		await project();
		const plan = await planOf("plans/mod", "plans/moved");

		const result = await carryOut({ plan });

		expect(result).toEqual({ kind: "moved", stagingLeft: null });
		expect(await readdir(join(root, "plans"))).toEqual([".aide", "moved"]);
		expect(await readdir(join(root, "plans", "moved"))).toEqual([".aide", "a", "e"]);
		const moved = await readFile(join(root, "plans", "moved", ".aide"), "utf8");
		expect(moved).toContain("approval: proposed");
		expect(moved).toContain("alignment: unreviewed");
		expect(moved).toContain("scope: plans/moved");
	});

	it("moves into missing folders and keeps unedited specs byte for byte, with their modification time", async () => {
		await put(".aide/intent.aide");
		await put("plans/mod/.aide", "---\nscope: elsewhere\nalignment: unreviewed\napproval: proposed\n---\n");
		const before = await stat(join(root, "plans", "mod", ".aide"));
		const bytes = await readFile(join(root, "plans", "mod", ".aide"));
		const plan = await planOf("plans/mod", "new/deep/mod");
		expect(plan.edits).toEqual([]);

		const result = await carryOut({ plan });

		expect(result.kind).toBe("moved");
		const after = await stat(join(root, "new", "deep", "mod", ".aide"));
		expect(await readFile(join(root, "new", "deep", "mod", ".aide"))).toEqual(bytes);
		expect(after.mtimeMs).toBe(before.mtimeMs);
		expect(await readdir(join(root, "plans"))).toEqual([]);
	});

	it("renames a folder in place under a new name", async () => {
		await project();
		const plan = await planOf("plans/mod", "plans/renamed");

		const result = await carryOut({ plan });

		expect(result.kind).toBe("moved");
		expect(await readdir(join(root, "plans"))).toEqual([".aide", "renamed"]);
		expect((await readdir(join(root, "plans", "renamed"), { withFileTypes: true })).map((d) => d.name)).toContain("e");
	});

	it.runIf(caseInsensitive)("renames a folder to the same name in another letter case", async () => {
		await project();
		const plan = await planOf("plans/mod", "plans/MOD");
		expect(plan.caseOnly).toBe(true);

		const result = await carryOut({ plan });

		expect(result.kind).toBe("moved");
		expect(await readdir(join(root, "plans"))).toEqual([".aide", "MOD"]);
		expect(await readFile(join(root, "plans", "MOD", ".aide"), "utf8")).toContain("scope: plans/MOD");
	});

	it("reports a staging folder it cannot remove after the move, and still answers moved", async () => {
		await project();
		const plan = await planOf("plans/mod", "plans/moved");
		rmdirMock.mockImplementation(async (path, ...rest) => {
			if (String(path).includes(".aide-move-")) throw denied("EIO");
			return realFs.rmdir(path, ...rest);
		});

		const result = await carryOut({ plan });

		expect(result.kind).toBe("moved");
		expect(result.kind === "moved" && result.stagingLeft).toMatch(/\.mod\.aide-move-[0-9a-f]{8}$/);
	});

	it("recovers from a folder rename that is locked twice and then free", async () => {
		await project();
		const plan = await planOf("plans/mod", "plans/moved");
		let tries = 0;
		rename.mockImplementation(async (from, to) => {
			if (String(from) === plan.fromAbs && ++tries <= 2) throw denied("EBUSY");
			return realFs.rename(from, to);
		});

		const result = await carryOut({ plan });

		expect(result.kind).toBe("moved");
		expect(tries).toBe(3);
	});
});

describe("carryOut: a failure leaves the project as it was", () => {
	async function expectUntouched(before: Record<string, string | null>, result: Awaited<ReturnType<typeof carryOut>>) {
		expect(result.kind).toBe("failed");
		if (result.kind === "failed") expect(result.leftovers).toEqual([]);
		expect(await snapshot()).toEqual(before);
	}

	it("when the staging folder cannot be made", async () => {
		await project();
		const plan = await planOf("plans/mod", "plans/moved");
		const before = await snapshot();
		mkdirMock.mockImplementation(async (path, ...rest) => {
			if (String(path).includes(".aide-move-")) throw denied("EACCES");
			return realFs.mkdir(path, ...rest);
		});

		await expectUntouched(before, await carryOut({ plan }));
	});

	it("when a staged file cannot be written", async () => {
		await project();
		const plan = await planOf("plans/mod", "plans/moved");
		const before = await snapshot();
		writeFileMock.mockRejectedValue(denied("ENOSPC"));

		await expectUntouched(before, await carryOut({ plan }));
	});

	it("when a missing folder cannot be created, removing the ones already made", async () => {
		await project();
		const plan = await planOf("plans/mod", "one/two/three/mod");
		const before = await snapshot();
		mkdirMock.mockImplementation(async (path, ...rest) => {
			if (String(path).endsWith("two")) throw denied("EACCES");
			return realFs.mkdir(path, ...rest);
		});

		await expectUntouched(before, await carryOut({ plan }));
	});

	it.each(["EPERM", "EACCES", "EXDEV"])("when the folder rename fails with %s", async (code) => {
		await project();
		const plan = await planOf("plans/mod", "fresh/moved");
		const before = await snapshot();
		rename.mockImplementation(async (from, to) => {
			if (String(from) === plan.fromAbs) throw denied(code);
			return realFs.rename(from, to);
		});

		await expectUntouched(before, await carryOut({ plan }));
	});

	it("when the second spec swap fails, restoring the first", async () => {
		await project();
		const plan = await planOf("plans/mod", "fresh/moved");
		expect(plan.edits.length).toBeGreaterThanOrEqual(2);
		const before = await snapshot();
		let swaps = 0;
		rename.mockImplementation(async (from, to) => {
			if (String(from).includes(".aide-move-") && !String(from).endsWith(".back") && ++swaps === 2) throw denied("EIO");
			return realFs.rename(from, to);
		});

		await expectUntouched(before, await carryOut({ plan }));
	});

	it("when a spec changed after the preview", async () => {
		await project();
		const plan = await planOf("plans/mod", "plans/moved");
		await realFs.writeFile(join(root, "plans", "mod", "a", ".aide"), `${PROPOSED}changed\n`);
		const before = await snapshot();

		const result = await carryOut({ plan });

		await expectUntouched(before, result);
		expect(result.kind === "failed" && result.error).toContain("plans/mod/a/.aide");
	});

	it("when an entry was added after the preview", async () => {
		await project();
		const plan = await planOf("plans/mod", "plans/moved");
		await put("plans/mod/e/main.py", "print(1)");
		const before = await snapshot();

		const result = await carryOut({ plan });

		await expectUntouched(before, result);
		expect(result.kind === "failed" && result.error).toContain("plans/mod/e/main.py");
	});

	it("when something took the destination's name after the preview", async () => {
		await project();
		const plan = await planOf("plans/mod", "plans/moved");
		await put("plans/moved/x.txt", "taken");
		const before = await snapshot();

		await expectUntouched(before, await carryOut({ plan }));
	});

	it("and reports both places when the folder cannot be renamed back, deleting nothing", async () => {
		await project();
		const plan = await planOf("plans/mod", "fresh/moved");
		let swaps = 0;
		rename.mockImplementation(async (from, to) => {
			if (String(from).includes(".aide-move-") && !String(from).endsWith(".back") && ++swaps === 1) throw denied("EIO");
			if (String(from) === plan.toAbs) throw denied("EXDEV");
			return realFs.rename(from, to);
		});

		const result = await carryOut({ plan });

		expect(result.kind).toBe("failed");
		const leftovers = result.kind === "failed" ? result.leftovers : [];
		expect(leftovers.some((line) => line.includes(plan.toAbs) && line.includes(plan.fromAbs))).toBe(true);
		expect(await readdir(join(root, "fresh", "moved"))).toEqual([".aide", "a", "e"]);
		expect(await readFile(join(root, "fresh", "moved", ".aide"), "utf8")).toBe(APPROVED);
	});
});

describe("carryOut: an edit made by someone else is never overwritten", () => {
	const USER = "---\napproval: approved\n---\n\nthe user's own edit\n";

	/** Whether a rename call is one of the staged-file swaps (not a roll back of a `.back` file). */
	function isSwap(from: unknown): boolean {
		return String(from).includes(".aide-move-") && !String(from).endsWith(".back");
	}

	async function setup() {
		await project();
		const plan = await planOf("plans/mod", "fresh/moved");
		expect(plan.edits.length).toBeGreaterThanOrEqual(2);
		const [first, second] = plan.edits as [MovePlan["edits"][number], MovePlan["edits"][number]];
		return { plan, first, second, before: await snapshot() };
	}

	function leftoversOf(result: Awaited<ReturnType<typeof carryOut>>): string[] {
		if (result.kind !== "failed") throw new Error("expected failed");
		return result.leftovers;
	}

	it("fails and keeps the user's bytes when the second spec is edited during the first swap", async () => {
		const { plan, first, second, before } = await setup();
		const secondAbs = join(plan.toAbs, second.rel);
		let swaps = 0;
		rename.mockImplementation(async (from, to) => {
			if (isSwap(from) && ++swaps === 1) await realFs.writeFile(secondAbs, USER);
			return realFs.rename(from, to);
		});

		const result = await carryOut({ plan });

		expect(result.kind === "failed" && result.error).toBe(`fresh/moved/${second.rel} changed while the move was running.`);
		expect(leftoversOf(result)).toEqual([]);
		const after = await snapshot();
		expect(after[`plans/mod/${second.rel}`]).toBe(Buffer.from(USER).toString("base64"));
		expect(after[`plans/mod/${first.rel}`]).toBe(before[`plans/mod/${first.rel}`]);
		expect({ ...after, [`plans/mod/${second.rel}`]: before[`plans/mod/${second.rel}`] }).toEqual(before);
	});

	it("fails the same way when the edit lands during a locked retry of its own swap", async () => {
		const { plan, second, before } = await setup();
		const secondAbs = join(plan.toAbs, second.rel);
		let swaps = 0;
		rename.mockImplementation(async (from, to) => {
			if (isSwap(from) && ++swaps === 2) {
				await realFs.writeFile(secondAbs, USER);
				throw denied("EBUSY");
			}
			return realFs.rename(from, to);
		});

		const result = await carryOut({ plan });

		expect(result.kind === "failed" && result.error).toBe(`fresh/moved/${second.rel} changed while the move was running.`);
		expect(leftoversOf(result)).toEqual([]);
		const after = await snapshot();
		expect(after[`plans/mod/${second.rel}`]).toBe(Buffer.from(USER).toString("base64"));
		expect({ ...after, [`plans/mod/${second.rel}`]: before[`plans/mod/${second.rel}`] }).toEqual(before);
		expect(swaps).toBe(2);
	});

	it("keeps a spec edited after its swap, naming it under the old place and the file with the original bytes", async () => {
		const { plan, first, before } = await setup();
		const firstAbs = join(plan.toAbs, first.rel);
		let swaps = 0;
		rename.mockImplementation(async (from, to) => {
			if (isSwap(from) && ++swaps === 2) await realFs.writeFile(firstAbs, USER);
			return realFs.rename(from, to);
		});

		const result = await carryOut({ plan });

		const leftovers = leftoversOf(result);
		expect(leftovers).toHaveLength(1);
		const kept = join(plan.fromAbs, first.rel);
		expect(leftovers[0]).toContain(`${kept} was changed after the move corrected it, so it was left as it is.`);
		const back = /in (.*)\.$/.exec(leftovers[0]!)![1]!;
		expect(back.endsWith(".back")).toBe(true);
		expect(await readFile(back)).toEqual(first.original);
		expect(await readFile(kept, "utf8")).toBe(USER);
		expect(await readdir(join(root, "plans"))).toContain("mod");
		for (const [path, bytes] of Object.entries(before)) {
			if (path !== `plans/mod/${first.rel}`) expect((await snapshot())[path]).toBe(bytes);
		}
	});

	it("names the spec under the new place when the folder cannot be renamed back either", async () => {
		const { plan, first } = await setup();
		const firstAbs = join(plan.toAbs, first.rel);
		let swaps = 0;
		rename.mockImplementation(async (from, to) => {
			if (isSwap(from) && ++swaps === 2) await realFs.writeFile(firstAbs, USER);
			if (String(from) === plan.toAbs) throw denied("EXDEV");
			return realFs.rename(from, to);
		});

		const leftovers = leftoversOf(await carryOut({ plan }));

		expect(leftovers.some((line) => line.includes(`${firstAbs} was changed after the move corrected it`))).toBe(true);
		expect(leftovers.some((line) => line.includes(plan.toAbs) && line.includes(plan.fromAbs))).toBe(true);
		expect(await readFile(firstAbs, "utf8")).toBe(USER);
	});

	it("reports a corrected spec deleted before the roll back and does not recreate it", async () => {
		const { plan, first } = await setup();
		const firstAbs = join(plan.toAbs, first.rel);
		let swaps = 0;
		rename.mockImplementation(async (from, to) => {
			if (isSwap(from) && ++swaps === 2) await realFs.unlink(firstAbs);
			return realFs.rename(from, to);
		});

		const leftovers = leftoversOf(await carryOut({ plan }));

		const gone = join(plan.fromAbs, first.rel);
		expect(leftovers).toHaveLength(1);
		expect(leftovers[0]).toContain(`${gone} was changed after the move corrected it`);
		await expect(readFile(gone)).rejects.toThrow();
	});

	it("says nothing about a spec the user already put back to its original bytes", async () => {
		const { plan, first, before } = await setup();
		const firstAbs = join(plan.toAbs, first.rel);
		let swaps = 0;
		rename.mockImplementation(async (from, to) => {
			if (isSwap(from) && ++swaps === 2) await realFs.writeFile(firstAbs, first.original);
			return realFs.rename(from, to);
		});

		const result = await carryOut({ plan });

		expect(result.kind).toBe("failed");
		expect(leftoversOf(result)).toEqual([]);
		expect(await snapshot()).toEqual(before);
	});
});

/** Where a blocker row is placed: the folder itself, a child, a great-grandchild under a chain of clean specs. */
const DEPTHS = [
	["in the folder itself", ""],
	["in a child", "a"],
	["in a great-grandchild", "a/b/c"],
] as const;

/** What a blocker adds: files and folders under its parent, and the entry the report names. */
const BLOCKERS = [
	["a code file", { files: ["index.ts"], folders: [] as string[], named: "index.ts" }],
	["a plan.aide", { files: ["plan.aide"], folders: [] as string[], named: "plan.aide" }],
	["an empty file", { files: ["notes"], folders: [] as string[], named: "notes" }],
	["a hidden folder holding a file", { files: [".hid/f"], folders: [".hid"], named: ".hid" }],
] as const;

/** Where in the move the blocker appears. */
const WINDOWS = ["between the recheck and the folder rename", "between the folder rename and the last file swap"] as const;

async function chain(): Promise<void> {
	await put(".aide/intent.aide");
	await put("plans/.aide");
	for (const dir of ["", "s", "a", "a/s", "a/b", "a/b/s", "a/b/c", "a/b/c/s"]) {
		await put(`plans/mod/${dir === "" ? "" : `${dir}/`}.aide`);
	}
}

describe("carryOut: a blocker appearing after the final recheck", () => {
	describe.each(BLOCKERS)("%s", (_label, blocker) => {
		describe.each(DEPTHS)("%s", (_depth, at) => {
			it.each(WINDOWS)("%s: nothing is carried along and nothing is lost", async (window) => {
				await chain();
				const plan = await planOf("plans/mod", "plans/moved");
				const before = await snapshot();
				const prefix = at === "" ? "" : `${at}/`;
				const plant = async (base: string): Promise<void> => {
					for (const folder of blocker.folders) await realFs.mkdir(join(base, prefix, folder), { recursive: true });
					for (const file of blocker.files) {
						await realFs.mkdir(dirname(join(base, prefix, file)), { recursive: true });
						await realFs.writeFile(join(base, prefix, file), file === "notes" ? "" : "planted");
					}
				};
				let swaps = 0;
				rename.mockImplementation(async (from, to) => {
					const source = String(from);
					if (window === WINDOWS[0] && source === plan.fromAbs) await plant(plan.fromAbs);
					if (window === WINDOWS[1] && source.includes(".aide-move-") && !source.endsWith(".back")) {
						swaps += 1;
						if (swaps === plan.edits.length) await plant(plan.toAbs);
					}
					return realFs.rename(from, to);
				});

				const result = await carryOut({ plan });

				expect(result.kind).toBe("failed");
				if (result.kind !== "failed") return;
				expect(result.leftovers).toEqual([]);
				expect(result.error).toContain(`plans/moved/${prefix}${blocker.named}`);
				const expected = { ...before };
				for (const folder of blocker.folders) expected[`plans/mod/${prefix}${folder}`] = null;
				for (const file of blocker.files) {
					expected[`plans/mod/${prefix}${file}`] = Buffer.from(file === "notes" ? "" : "planted").toString("base64");
				}
				expect(await snapshot()).toEqual(Object.fromEntries(Object.entries(expected).sort(([a], [b]) => a.localeCompare(b))));
			});
		});
	});
});

describe("carryOut: a real move with a file held open", () => {
	it.runIf(process.platform === "win32")("completes or leaves the tree as it was", async () => {
		await project();
		const plan = await planOf("plans/mod", "plans/moved");
		const before = await snapshot();
		const handle = await open(join(root, "plans", "mod", "a", ".aide"), "r");

		let result: Awaited<ReturnType<typeof carryOut>>;
		try {
			result = await carryOut({ plan });
		} finally {
			await handle.close();
		}

		if (result.kind === "failed") {
			expect(result.leftovers).toEqual([]);
			expect(await snapshot()).toEqual(before);
		} else {
			expect(await readdir(join(root, "plans", "moved"))).toEqual([".aide", "a", "e"]);
		}
	});
});
