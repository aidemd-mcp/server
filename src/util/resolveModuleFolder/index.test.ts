import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { mkdtemp, mkdir, writeFile, rm, symlink, realpath } from "node:fs/promises";
import { join } from "node:path";
import { tmpdir } from "node:os";
import resolveModuleFolder from "./index.js";

const failing = vi.hoisted(() => ({ call: null as string | null, code: "EIO", calls: [] as string[] }));

vi.mock("node:fs/promises", async (importOriginal) => {
	const actual = await importOriginal<typeof import("node:fs/promises")>();
	const guard = <A extends unknown[], R>(name: string, real: (...args: A) => Promise<R>) =>
		(...args: A): Promise<R> => {
			failing.calls.push(name);
			if (failing.call !== name) return real(...args);
			return Promise.reject(Object.assign(new Error(failing.code), { code: failing.code }));
		};
	return {
		...actual,
		default: actual,
		lstat: guard("lstat", actual.lstat as (...args: unknown[]) => Promise<unknown>),
		realpath: guard("realpath", actual.realpath as (...args: unknown[]) => Promise<unknown>),
		stat: guard("stat", actual.stat as (...args: unknown[]) => Promise<unknown>),
	};
});

let tempDir: string;
let root: string;
let outsideDir: string;

beforeEach(async () => {
	tempDir = await realpath(await mkdtemp(join(tmpdir(), "aide-modfolder-")));
	root = join(tempDir, "project");
	outsideDir = join(tempDir, "elsewhere");
	await mkdir(root);
	await mkdir(outsideDir);
});

afterEach(async () => {
	failing.call = null;
	failing.calls = [];
	await rm(tempDir, { recursive: true, force: true });
});

/** Creates a directory link, or returns false when the platform cannot make one. */
async function tryLink(target: string, path: string): Promise<boolean> {
	try {
		await symlink(target, path, "junction");
		return true;
	} catch {
		return false;
	}
}

describe("resolveModuleFolder", () => {
	it("answers ok with the real root-relative place of a folder", async () => {
		await mkdir(join(root, "src", "mod"), { recursive: true });
		expect(await resolveModuleFolder({ root, path: "src/mod" })).toEqual({
			kind: "ok",
			root: await realpath(root),
			abs: join(await realpath(root), "src", "mod"),
			rel: "src/mod",
		});
	});

	it("accepts an absolute path inside the project", async () => {
		await mkdir(join(root, "mod"));
		const result = await resolveModuleFolder({ root, path: join(root, "mod") });
		expect(result).toMatchObject({ kind: "ok", rel: "mod" });
	});

	it("ignores a trailing separator", async () => {
		await mkdir(join(root, "mod"));
		const result = await resolveModuleFolder({ root, path: "mod/" });
		expect(result).toMatchObject({ kind: "ok", rel: "mod" });
	});

	it("answers outside for a path above the root", async () => {
		expect(await resolveModuleFolder({ root, path: "../elsewhere" })).toEqual({ kind: "outside" });
	});

	it("answers outside for an absolute path elsewhere", async () => {
		expect(await resolveModuleFolder({ root, path: outsideDir })).toEqual({ kind: "outside" });
	});

	it("answers missing for a path that is not there, whatever its place", async () => {
		expect(await resolveModuleFolder({ root, path: "nope/deeper" })).toEqual({ kind: "missing" });
		expect(await resolveModuleFolder({ root, path: "../nowhere" })).toEqual({ kind: "missing" });
	});

	it("answers not-a-folder for a file", async () => {
		await writeFile(join(root, "file.txt"), "x");
		expect(await resolveModuleFolder({ root, path: "file.txt" })).toEqual({ kind: "not-a-folder" });
	});

	it.each([".", "./", "sub/.."])("answers project-root for %s", async (path) => {
		await mkdir(join(root, "sub"));
		expect(await resolveModuleFolder({ root, path })).toEqual({ kind: "project-root" });
	});

	// The folder is created under the spelling asked for (`.AIDE` is a real `.AIDE` folder), so the case fold in the judgement
	// is what answers on a case-sensitive disk as well as on a case-insensitive one.
	it.each([
		[".aide", ".aide/config"],
		[".AIDE", ".AIDE/config"],
		[".Aide", ".Aide/config"],
		[".aide/config", ".aide/config"],
		["a/../.aide", ".aide/config"],
	])("answers aide-folder for %s", async (path, created) => {
		await mkdir(join(root, ...created.split("/")), { recursive: true });
		expect(await resolveModuleFolder({ root, path })).toEqual({ kind: "aide-folder" });
	});

	it.each([
		[".hidden"],
		["src/.cache"],
		["node_modules"],
		["Node_Modules"],
		["src/DIST/inner"],
		["pkg/.git"],
		["build"],
		["coverage"],
	])("answers hidden-or-build for %s", async (path) => {
		await mkdir(join(root, path), { recursive: true });
		expect(await resolveModuleFolder({ root, path })).toEqual({ kind: "hidden-or-build" });
	});

	it("answers link for a link as the last segment, inside or outside", async () => {
		await mkdir(join(root, "real"));
		const insideLinked = await tryLink(join(root, "real"), join(root, "inner-link"));
		const outsideLinked = await tryLink(outsideDir, join(root, "outer-link"));
		if (!insideLinked || !outsideLinked) return;
		expect(await resolveModuleFolder({ root, path: "inner-link" })).toEqual({ kind: "link" });
		expect(await resolveModuleFolder({ root, path: "outer-link" })).toEqual({ kind: "link" });
	});

	it("answers link before it judges where the link leads", async () => {
		const linked = await tryLink(join(tempDir, "nowhere"), join(root, "dangling"));
		if (!linked) return;
		expect(await resolveModuleFolder({ root, path: "dangling" })).toEqual({ kind: "link" });
	});

	it("follows a link in the middle: inside it resolves to the real place, outside it is outside", async () => {
		await mkdir(join(root, "real", "mod"), { recursive: true });
		await mkdir(join(outsideDir, "mod"));
		const insideLinked = await tryLink(join(root, "real"), join(root, "via-inside"));
		const outsideLinked = await tryLink(outsideDir, join(root, "via-outside"));
		if (!insideLinked || !outsideLinked) return;
		expect(await resolveModuleFolder({ root, path: "via-inside/mod" })).toMatchObject({
			kind: "ok",
			rel: "real/mod",
		});
		expect(await resolveModuleFolder({ root, path: "via-outside/mod" })).toEqual({ kind: "outside" });
	});
});

describe("resolveModuleFolder: a path that cannot be looked up", () => {
	it("answers unreadable for a NUL anywhere in the path", async () => {
		expect(await resolveModuleFolder({ root, path: "src/mo\u0000d" })).toEqual({ kind: "unreadable" });
		expect(await resolveModuleFolder({ root, path: "\u0000" })).toEqual({ kind: "unreadable" });
	});

	it("answers unreadable for a path too long to look up", async () => {
		expect(await resolveModuleFolder({ root, path: "a".repeat(40000) })).toEqual({ kind: "unreadable" });
	});

	it("answers missing for a path beneath a file", async () => {
		await writeFile(join(root, "file.txt"), "x");
		expect(await resolveModuleFolder({ root, path: "file.txt/inner" })).toEqual({ kind: "missing" });
		expect(await resolveModuleFolder({ root, path: "file.txt/a/b" })).toEqual({ kind: "missing" });
	});

	it.each(["lstat", "realpath", "stat"])("answers unreadable when %s fails, whatever the error", async (call) => {
		await mkdir(join(root, "mod"));
		for (const code of ["EIO", "EPERM"]) {
			failing.call = call;
			failing.code = code;
			expect(await resolveModuleFolder({ root, path: "mod" })).toEqual({ kind: "unreadable" });
		}
	});

	it.runIf(process.platform === "win32").each([".aide::$DATA", "plans/mod::$DATA", "plans/mod::$INDEX_ALLOCATION", "plans/mod:x"])(
		"answers unreadable for the stream name %s without a filesystem call",
		async (path) => {
			failing.calls = [];
			expect(await resolveModuleFolder({ root, path })).toEqual({ kind: "unreadable" });
			expect(failing.calls).toEqual([]);
		},
	);

	it.runIf(process.platform !== "win32")("accepts an existing folder whose name holds a colon", async () => {
		await mkdir(join(root, "a:b"));
		expect(await resolveModuleFolder({ root, path: "a:b" })).toMatchObject({ kind: "ok", rel: "a:b" });
	});
});
