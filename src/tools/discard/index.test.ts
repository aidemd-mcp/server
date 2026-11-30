import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { mkdtemp, mkdir, writeFile, readFile, readdir, realpath, rm } from "node:fs/promises";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import cleanup from "@/tools/cleanup/index.js";
import discard from "./index.js";
import formatResult from "./formatResult/index.js";

const failing = vi.hoisted(() => ({ call: null as string | null }));

vi.mock("node:fs/promises", async (importOriginal) => {
	const actual = await importOriginal<typeof import("node:fs/promises")>();
	const guard = <A extends unknown[], R>(name: string, real: (...args: A) => Promise<R>) =>
		(...args: A): Promise<R> => {
			if (failing.call !== name) return real(...args);
			return Promise.reject(Object.assign(new Error("EIO"), { code: "EIO" }));
		};
	return {
		...actual,
		default: actual,
		lstat: guard("lstat", actual.lstat as (...args: unknown[]) => Promise<unknown>),
		realpath: guard("realpath", actual.realpath as (...args: unknown[]) => Promise<unknown>),
		stat: guard("stat", actual.stat as (...args: unknown[]) => Promise<unknown>),
	};
});

vi.setConfig({ testTimeout: 30_000, hookTimeout: 30_000 });

const PROPOSED = "---\napproval: proposed\n---\n\nbody\n";

let root: string;

/** The result of a call refused for one reason, listed or confirmed. */
function makeRefused(path: string, refusal: { kind: "stale-confirm" } | { kind: "folder"; why: "missing" | "unreadable" | "outside" }) {
	return { kind: "refused", path, refusal };
}

beforeEach(async () => {
	root = await realpath(await mkdtemp(join(tmpdir(), "aide-discard-tool-")));
});

afterEach(async () => {
	failing.call = null;
	await rm(root, { recursive: true, force: true });
});

async function put(rel: string, content = PROPOSED): Promise<void> {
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

async function plant(): Promise<void> {
	await put("plans/keep.txt", "keep");
	await put("plans/sibling/.aide");
	await put("plans/mod/.aide");
	await put("plans/mod/a/.aide");
	await mkdir(join(root, "plans/mod/empty"), { recursive: true });
	await put("src/code.ts", "export {};\n");
}

async function listCode(path = "plans/mod"): Promise<string> {
	const listed = await discard(root, { path });
	if (listed.kind !== "listed") throw new Error(`expected a listing, got ${JSON.stringify(listed)}`);
	return listed.listing.code;
}

describe("discard", () => {
	it("lists on the first call and removes nothing", async () => {
		await plant();
		const before = await snapshot();

		const result = await discard(root, { path: "plans/mod" });

		expect(result.kind).toBe("listed");
		if (result.kind !== "listed") return;
		expect(result.listing.folder).toBe("plans/mod");
		expect(result.listing.entries.map((entry) => entry.rel)).toEqual([".aide", "a", "a/.aide", "empty"]);
		expect(formatResult(result).text).toContain(result.listing.code);
		expect(await snapshot()).toEqual(before);
	});

	it("removes the folder whole on a second call with the listing's code and touches nothing else", async () => {
		await plant();
		const code = await listCode();
		const before = await snapshot();

		const result = await discard(root, { path: "plans/mod", confirm: code });

		expect(result.kind).toBe("removed");
		const after = await snapshot();
		const expected = new Map([...before].filter(([rel]) => rel !== "plans/mod" && !rel.startsWith("plans/mod/")));
		expect(after).toEqual(expected);
		expect(after.has("plans")).toBe(true);
	});

	it("keeps the parent folder when it ends up empty", async () => {
		await put("plans/mod/.aide");
		const code = await listCode();
		await discard(root, { path: "plans/mod", confirm: code });
		expect(await snapshot()).toEqual(new Map([["plans", null]]));
	});

	it("refuses a second confirmed call as missing", async () => {
		await plant();
		const code = await listCode();
		await discard(root, { path: "plans/mod", confirm: code });
		const before = await snapshot();

		const second = await discard(root, { path: "plans/mod", confirm: code });

		expect(second).toEqual(makeRefused("plans/mod", { kind: "folder", why: "missing" }));
		expect(await snapshot()).toEqual(before);
	});

	describe("a confirm that does not prove the folder as it is", () => {
		it("refuses a made-up code", async () => {
			await plant();
			const before = await snapshot();
			const result = await discard(root, { path: "plans/mod", confirm: "f".repeat(64) });
			expect(result).toEqual(makeRefused("plans/mod", { kind: "stale-confirm" }));
			expect(formatResult(result).isError).toBe(true);
			expect(await snapshot()).toEqual(before);
		});

		it("refuses a confirmed call with no listing before it", async () => {
			await plant();
			const before = await snapshot();
			const result = await discard(root, { path: "plans/mod", confirm: "not-a-code" });
			expect(result).toEqual(makeRefused("plans/mod", { kind: "stale-confirm" }));
			expect(await snapshot()).toEqual(before);
		});

		it("refuses the code of another folder", async () => {
			await plant();
			const other = await listCode("plans/sibling");
			const before = await snapshot();
			const result = await discard(root, { path: "plans/mod", confirm: other });
			expect(result).toEqual(makeRefused("plans/mod", { kind: "stale-confirm" }));
			expect(await snapshot()).toEqual(before);
		});

		it.each([
			["a spec added", async () => put("plans/mod/b/.aide")],
			["a spec changed", async () => put("plans/mod/a/.aide", `${PROPOSED}more\n`)],
			["an empty folder added", async () => mkdir(join(root, "plans/mod/new"), { recursive: true })],
			["an empty folder removed", async () => rm(join(root, "plans/mod/empty"), { recursive: true })],
		])("refuses a code from before %s", async (_label, change) => {
			await plant();
			const code = await listCode();
			await change();
			const before = await snapshot();

			const result = await discard(root, { path: "plans/mod", confirm: code });

			expect(result).toEqual(makeRefused("plans/mod", { kind: "stale-confirm" }));
			expect(await snapshot()).toEqual(before);
		});
	});

	it("lists and removes a folder once its plan and brief are abandoned and cleaned up", async () => {
		await plant();
		await put("plans/mod/plan.aide", "---\nstatus: abandoned\n---\n\n- [ ] step\n");
		await put("plans/mod/brief.aide", "---\nstatus: abandoned\n---\n");
		const blocked = await discard(root, { path: "plans/mod" });
		expect(blocked.kind).toBe("refused");

		const cleaned = await cleanup(root, { path: "plans/mod", dryRun: false });
		expect(cleaned.kind).toBe("removed");

		const code = await listCode();
		expect((await discard(root, { path: "plans/mod", confirm: code })).kind).toBe("removed");
	});

	it("refuses the project root, .aide and a missing folder in both calls", async () => {
		await plant();
		await put(".aide/intent.aide");
		const before = await snapshot();
		for (const path of [".", ".aide", "plans/gone"]) {
			expect((await discard(root, { path })).kind).toBe("refused");
			expect((await discard(root, { path, confirm: "f".repeat(64) })).kind).toBe("refused");
		}
		expect(await snapshot()).toEqual(before);
	});
});

describe("discard: a path that cannot be looked up", () => {
	/** Calls the tool listed and confirmed, expecting a refusal each time, nothing thrown and the tree unchanged. */
	async function expectUnreadable(path: string): Promise<void> {
		await plant();
		const before = await snapshot();
		for (const confirm of [undefined, "f".repeat(64)]) {
			const result = await discard(root, { path, confirm });
			expect(result).toEqual(makeRefused(path, { kind: "folder", why: "unreadable" }));
			expect(formatResult(result)).toEqual({
				text: `Discard of ${path} was refused. Nothing was removed.
${path} cannot be looked up, so it is not a planned module`,
				isError: true,
			});
		}
		expect(await snapshot()).toEqual(before);
	}

	it.each([
		["a NUL byte", "plans/mo\u0000d"],
		["a 40000-character path", "a".repeat(40000)],
	])("refuses %s", async (_label, path) => {
		await expectUnreadable(path);
	});

	it("refuses a path beneath a file as missing, never thrown", async () => {
		await plant();
		const before = await snapshot();
		for (const confirm of [undefined, "f".repeat(64)]) {
			const result = await discard(root, { path: "plans/keep.txt/inner", confirm });
			expect(result).toEqual(makeRefused("plans/keep.txt/inner", { kind: "folder", why: "missing" }));
		}
		expect(await snapshot()).toEqual(before);
	});

	it.runIf(process.platform === "win32").each([".aide::$DATA", "plans/mod::$DATA", "plans/mod::$INDEX_ALLOCATION"])(
		"refuses the stream name %s",
		async (path) => {
			await expectUnreadable(path);
		},
	);

	it.each(["lstat", "realpath", "stat"])("refuses a folder whose %s fails with EIO", async (call) => {
		await plant();
		const before = await snapshot();
		failing.call = call;
		for (const confirm of [undefined, "f".repeat(64)]) {
			const result = await discard(root, { path: "plans/mod", confirm });
			expect(result).toEqual(makeRefused("plans/mod", { kind: "folder", why: "unreadable" }));
		}
		failing.call = null;
		expect(await snapshot()).toEqual(before);
	});
});

/** Every spelling of a path that leaves the root's volume, built for this machine's drives. */
function buildOtherVolumes(): { label: string; path: string }[] {
	const own = tmpdir().slice(0, 1).toUpperCase();
	const absent = [..."ABCDEFGHIJKLMNOPQRSTUVWXYZ"].reverse().find((letter) => !existsSync(`${letter}:\\`)) ?? "Z";
	return [
		{ label: "an absent drive", path: `${absent}:/x` },
		{ label: "an absent drive without a separator", path: `${absent}:x` },
		{ label: "an absent drive verbatim", path: `${absent}:\\x` },
		{ label: "a device spelling of the root drive", path: `\\\\.\\${own}:\\x` },
		{ label: "a device name", path: "\\\\.\\NUL" },
		{ label: "a share", path: "\\\\nohost\\share\\x" },
	];
}

describe.runIf(process.platform === "win32")("discard: a path on another volume", () => {
	it.each(buildOtherVolumes().map(({ label, path }) => [label, path]))(
		"refuses %s (%s) as outside, listed and confirmed, in time and without a change",
		async (_label, path) => {
			await plant();
			const code = await listCode();
			const before = await snapshot();
			for (const confirm of [undefined, code, "0".repeat(64)]) {
				const started = Date.now();
				const result = await discard(root, { path, confirm });
				expect(Date.now() - started).toBeLessThan(500);
				expect(result).toEqual(makeRefused(path, { kind: "folder", why: "outside" }));
				expect(formatResult(result).isError).toBe(true);
				expect(await snapshot()).toEqual(before);
			}
		},
	);
});
