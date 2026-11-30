import { mkdtemp, mkdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("node:fs/promises", async (importOriginal) => {
	const actual = await importOriginal<typeof import("node:fs/promises")>();
	return { ...actual, readFile: vi.fn(actual.readFile) };
});

import * as fs from "node:fs/promises";
import readFolderSpec from "./index.js";

const readFileMock = fs.readFile as unknown as ReturnType<typeof vi.fn>;

let folder: string;
let actualReadFile: typeof fs.readFile;

beforeEach(async () => {
	const actual = await vi.importActual<typeof import("node:fs/promises")>("node:fs/promises");
	actualReadFile = actual.readFile;
	readFileMock.mockImplementation(actualReadFile as never);
	folder = await mkdtemp(join(tmpdir(), "read-folder-spec-"));
});

afterEach(async () => {
	await rm(folder, { recursive: true, force: true });
});

describe("readFolderSpec", () => {
	it("reads .aide", async () => {
		await writeFile(join(folder, ".aide"), "intent: a\n");
		expect(await readFolderSpec({ folder })).toEqual({ path: join(folder, ".aide"), content: "intent: a\n" });
	});

	it("falls back to intent.aide when there is no .aide", async () => {
		await writeFile(join(folder, "intent.aide"), "intent: b\n");
		expect(await readFolderSpec({ folder })).toEqual({ path: join(folder, "intent.aide"), content: "intent: b\n" });
	});

	it("prefers .aide when both exist", async () => {
		await writeFile(join(folder, ".aide"), "first");
		await writeFile(join(folder, "intent.aide"), "second");
		expect((await readFolderSpec({ folder }))?.content).toBe("first");
	});

	it("does not count a .aide folder as a spec and falls through to intent.aide", async () => {
		await mkdir(join(folder, ".aide"));
		await writeFile(join(folder, "intent.aide"), "intent: c\n");
		expect(await readFolderSpec({ folder })).toEqual({ path: join(folder, "intent.aide"), content: "intent: c\n" });
	});

	it("returns null when the only .aide is a folder", async () => {
		await mkdir(join(folder, ".aide"));
		expect(await readFolderSpec({ folder })).toBeNull();
	});

	it("returns null when the folder holds no spec", async () => {
		expect(await readFolderSpec({ folder })).toBeNull();
	});

	it("returns null when the folder does not exist", async () => {
		expect(await readFolderSpec({ folder: join(folder, "missing") })).toBeNull();
	});

	it("returns the spec with content null when it exists and the read failed", async () => {
		await writeFile(join(folder, ".aide"), "intent: d\n");
		readFileMock.mockRejectedValue(Object.assign(new Error("denied"), { code: "EACCES" }));
		expect(await readFolderSpec({ folder })).toEqual({ path: join(folder, ".aide"), content: null });
	});

	it("lets a later readable spec win over an earlier unreadable one", async () => {
		await writeFile(join(folder, ".aide"), "unreadable");
		await writeFile(join(folder, "intent.aide"), "readable");
		readFileMock.mockImplementation((async (path: string, ...rest: unknown[]) => {
			if (String(path).endsWith(`${join(folder, ".aide")}`)) throw Object.assign(new Error("denied"), { code: "EACCES" });
			return (actualReadFile as (...args: unknown[]) => Promise<string>)(path, ...rest);
		}) as never);
		expect(await readFolderSpec({ folder })).toEqual({ path: join(folder, "intent.aide"), content: "readable" });
	});
});
