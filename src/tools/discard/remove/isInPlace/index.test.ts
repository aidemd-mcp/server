import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { mkdir, mkdtemp, realpath, rm, stat, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import isInPlace from "./index.js";

let root: string;

beforeEach(async () => {
	root = await realpath(await mkdtemp(join(tmpdir(), "aide-discard-inplace-")));
	await mkdir(join(root, "folder/inner"), { recursive: true });
	await writeFile(join(root, "folder/inner/file.txt"), "x");
	await writeFile(join(root, "other.txt"), "y");
});

afterEach(async () => {
	await rm(root, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 });
});

async function link(target: string, path: string): Promise<void> {
	try {
		await symlink(target, path, "junction");
	} catch {
		await symlink(target, path, "dir");
	}
}

async function identityOf(path: string): Promise<{ dev: bigint; ino: bigint }> {
	const stats = await stat(path, { bigint: true });
	return { dev: stats.dev, ino: stats.ino };
}

describe("isInPlace", () => {
	it("is true for a real file and a real folder, as the kind it is", async () => {
		expect(await isInPlace({ abs: join(root, "folder/inner/file.txt"), kind: "file" })).toBe(true);
		expect(await isInPlace({ abs: join(root, "folder/inner"), kind: "folder" })).toBe(true);
	});

	it("is false for a file asked as a folder and a folder asked as a file", async () => {
		expect(await isInPlace({ abs: join(root, "folder/inner/file.txt"), kind: "folder" })).toBe(false);
		expect(await isInPlace({ abs: join(root, "folder/inner"), kind: "file" })).toBe(false);
	});

	it("is false for a path that is not there", async () => {
		expect(await isInPlace({ abs: join(root, "folder/missing"), kind: "folder" })).toBe(false);
		expect(await isInPlace({ abs: join(root, "folder/missing.txt"), kind: "file" })).toBe(false);
	});

	it("is false for a junction or a folder link, and for anything beneath one", async () => {
		await link(join(root, "folder"), join(root, "linked"));

		expect(await isInPlace({ abs: join(root, "linked"), kind: "folder" })).toBe(false);
		expect(await isInPlace({ abs: join(root, "linked/inner"), kind: "folder" })).toBe(false);
		expect(await isInPlace({ abs: join(root, "linked/inner/file.txt"), kind: "file" })).toBe(false);
	});

	it("is true when the identity is the file's own and false when it is another file's", async () => {
		const own = await identityOf(join(root, "folder/inner/file.txt"));
		const another = await identityOf(join(root, "other.txt"));

		expect(await isInPlace({ abs: join(root, "folder/inner/file.txt"), kind: "file", identity: own })).toBe(true);
		expect(await isInPlace({ abs: join(root, "folder/inner/file.txt"), kind: "file", identity: another })).toBe(false);
		expect(
			await isInPlace({ abs: join(root, "folder/inner/file.txt"), kind: "file", identity: { dev: own.dev, ino: own.ino + 1n } }),
		).toBe(false);
	});

	it("is false, never a throw, when the path cannot be looked up", async () => {
		expect(await isInPlace({ abs: `${root}${String.fromCharCode(0)}x`, kind: "folder" })).toBe(false);
	});
});
