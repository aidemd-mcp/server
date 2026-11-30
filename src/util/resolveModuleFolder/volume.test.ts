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
		stat: vi.fn((path: string) => {
			touched.paths.push(String(path));
			return actual.stat(path);
		}),
	};
});

import resolveModuleFolder from "./index.js";

/** The first drive letter from Z down that has no drive behind it. */
function absentDriveLetter(): string {
	for (const letter of "ZYXWVUTSRQPONMLKJIHGFEDCBA") if (!existsSync(`${letter}:\\`)) return letter;
	throw new Error("every drive letter is in use");
}

let base: string;
let root: string;

beforeAll(async () => {
	if (process.platform !== "win32") return;
	base = await realRealpath(await mkdtemp(join(tmpdir(), "module-volume-")));
	root = join(base, "project");
	await mkdir(root, { recursive: true });
});

afterAll(async () => {
	if (process.platform !== "win32") return;
	await rm(base, { recursive: true, force: true });
});

beforeEach(() => {
	touched.paths.length = 0;
});

describe.runIf(process.platform === "win32")("resolveModuleFolder across volumes", () => {
	it.each([
		["a drive letter that does not exist", () => `${absentDriveLetter()}:\\x`],
		["that drive letter with forward slashes", () => `${absentDriveLetter()}:/x`],
		["a verbatim spelling of it", () => `\\\\?\\${absentDriveLetter()}:\\x`],
		["a device spelling of an existing drive", () => "\\\\.\\C:\\x"],
		["the project's own folder in verbatim spelling", () => `\\\\?\\${root}`],
		["a device name", () => "\\\\.\\NUL"],
		["a share", () => "\\\\host\\share\\x"],
		["a share with forward slashes", () => "//host/share/x"],
	])("answers outside for %s and never touches the path", async (_name, makePath) => {
		await expect(resolveModuleFolder({ root, path: makePath() })).resolves.toEqual({ kind: "outside" });
		expect(touched.paths).toEqual([]);
	});
});
