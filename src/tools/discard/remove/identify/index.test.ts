import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { mkdir, mkdtemp, realpath, rm, stat, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import identify from "./index.js";

let root: string;

beforeEach(async () => {
	root = await realpath(await mkdtemp(join(tmpdir(), "aide-discard-identify-")));
	await mkdir(join(root, "folder"));
	await writeFile(join(root, "file.txt"), "x");
});

afterEach(async () => {
	await rm(root, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 });
});

describe("identify", () => {
	it("gives a real folder's and a real file's own identity", async () => {
		for (const [name, kind] of [
			["folder", "folder"],
			["file.txt", "file"],
		] as const) {
			const stats = await stat(join(root, name), { bigint: true });

			expect(await identify({ abs: join(root, name), kind })).toEqual({ dev: stats.dev, ino: stats.ino });
		}
	});

	it("gives null for the other kind, a missing path, a junction and a path that cannot be looked up", async () => {
		try {
			await symlink(join(root, "folder"), join(root, "linked"), "junction");
		} catch {
			await symlink(join(root, "folder"), join(root, "linked"), "dir");
		}

		expect(await identify({ abs: join(root, "folder"), kind: "file" })).toBeNull();
		expect(await identify({ abs: join(root, "file.txt"), kind: "folder" })).toBeNull();
		expect(await identify({ abs: join(root, "missing"), kind: "folder" })).toBeNull();
		expect(await identify({ abs: join(root, "linked"), kind: "folder" })).toBeNull();
		expect(await identify({ abs: `${root}${String.fromCharCode(0)}x`, kind: "folder" })).toBeNull();
	});
});
