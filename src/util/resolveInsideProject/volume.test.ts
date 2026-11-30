import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { existsSync } from "node:fs";
import { mkdir, mkdtemp, realpath as realRealpath, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

const touched = vi.hoisted(() => ({ paths: [] as string[] }));

vi.mock("node:fs/promises", async (importOriginal) => {
	const actual = await importOriginal<typeof import("node:fs/promises")>();
	return {
		...actual,
		realpath: vi.fn((path: string) => {
			touched.paths.push(String(path));
			return actual.realpath(path);
		}),
		lstat: vi.fn((path: string) => {
			touched.paths.push(String(path));
			return actual.lstat(path);
		}),
	};
});

import resolveInsideProject from "./index.js";

/** The first drive letter from Z down that has no drive behind it. */
function absentDriveLetter(): string {
	for (const letter of "ZYXWVUTSRQPONMLKJIHGFEDCBA") if (!existsSync(`${letter}:\\`)) return letter;
	throw new Error("every drive letter is in use");
}

let base: string;
let root: string;

beforeAll(async () => {
	if (process.platform !== "win32") return;
	base = await realRealpath(await mkdtemp(join(tmpdir(), "resolve-volume-")));
	root = join(base, "project");
	await mkdir(join(root, "src"), { recursive: true });
});

afterAll(async () => {
	if (process.platform !== "win32") return;
	await rm(base, { recursive: true, force: true });
});

beforeEach(() => {
	touched.paths.length = 0;
});

describe.runIf(process.platform === "win32")("resolveInsideProject across volumes", () => {
	it("answers outside for a drive letter that does not exist, in every spelling, and never throws", async () => {
		const letter = absentDriveLetter();
		for (const path of [`${letter}:\\x`, `${letter}:/x`, `\\\\?\\${letter}:\\x`, `\\\\.\\${letter}:\\x`]) {
			await expect(resolveInsideProject({ root, path })).resolves.toEqual({ kind: "outside" });
		}
	});

	it("answers outside for a device spelling of an existing drive", async () => {
		await expect(resolveInsideProject({ root, path: "\\\\.\\C:\\x" })).resolves.toEqual({ kind: "outside" });
	});

	it.each([["\\\\.\\NUL"], ["\\\\?\\GLOBALROOT\\Device\\x"], ["\\\\?\\UNC\\host\\share\\x"], ["\\\\host\\share\\x"], ["//host/share/x"]])(
		"answers outside for %s and passes nothing to realpath or lstat",
		async (path) => {
			touched.paths.length = 0;
			await expect(resolveInsideProject({ root, path })).resolves.toEqual({ kind: "outside" });
			expect(touched.paths).toEqual([]);
		},
	);

	it("never passes a share or device path to the filesystem", async () => {
		await resolveInsideProject({ root, path: "\\\\host\\share\\x" });
		await resolveInsideProject({ root, path: "\\\\.\\NUL" });
		expect(touched.paths.filter((path) => path.startsWith("\\\\"))).toEqual([]);
	});

	it("still resolves a verbatim path to an existing folder in the project", async () => {
		const result = await resolveInsideProject({ root, path: `\\\\?\\${join(root, "src")}` });
		expect(result).toMatchObject({ kind: "ok", rel: "src" });
	});

	it("answers missing with its location for a verbatim path to a missing place in the project", async () => {
		const result = await resolveInsideProject({ root, path: `\\\\?\\${join(root, "src", "new", "deep")}` });
		expect(result).toMatchObject({ kind: "missing", location: { rel: "src/new/deep" } });
	});
});
