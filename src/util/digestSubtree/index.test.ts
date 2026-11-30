import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { mkdtemp, mkdir, writeFile, rename, rm } from "node:fs/promises";
import { join } from "node:path";
import { tmpdir } from "node:os";
import listSubtree from "@/util/listSubtree/index.js";
import type { SubtreeEntry } from "@/util/listSubtree/index.js";
import digestSubtree from "./index.js";

let tempDir: string;

beforeEach(async () => {
	tempDir = await mkdtemp(join(tmpdir(), "aide-digest-"));
	await mkdir(join(tempDir, "child"));
	await writeFile(join(tempDir, ".aide"), "root");
	await writeFile(join(tempDir, "child", ".aide"), "child");
});

afterEach(async () => {
	await rm(tempDir, { recursive: true, force: true });
});

async function digest(subject = ["child"]): Promise<string> {
	return digestSubtree({ subject, entries: await listSubtree({ dir: tempDir }) });
}

describe("digestSubtree", () => {
	it("returns SHA-256 hex", async () => {
		expect(await digest()).toMatch(/^[0-9a-f]{64}$/);
	});

	it("is equal for two listings of one state", async () => {
		expect(await digest()).toBe(await digest());
	});

	it("is equal for the same content under another root", async () => {
		const other = await mkdtemp(join(tmpdir(), "aide-digest-twin-"));
		try {
			await mkdir(join(other, "child"));
			await writeFile(join(other, ".aide"), "root");
			await writeFile(join(other, "child", ".aide"), "child");
			const twin = await digestSubtree({ subject: ["child"], entries: await listSubtree({ dir: other }) });
			expect(twin).toBe(await digest());
		} finally {
			await rm(other, { recursive: true, force: true });
		}
	});

	it("differs for a changed byte", async () => {
		const before = await digest();
		await writeFile(join(tempDir, "child", ".aide"), "childX");
		expect(await digest()).not.toBe(before);
	});

	it("differs for an added file", async () => {
		const before = await digest();
		await writeFile(join(tempDir, "extra.md"), "");
		expect(await digest()).not.toBe(before);
	});

	it("differs for a removed file", async () => {
		const before = await digest();
		await rm(join(tempDir, "child", ".aide"));
		expect(await digest()).not.toBe(before);
	});

	it("differs for a renamed file", async () => {
		const before = await digest();
		await rename(join(tempDir, "child", ".aide"), join(tempDir, "child", "intent.aide"));
		expect(await digest()).not.toBe(before);
	});

	it("differs for an added empty folder", async () => {
		const before = await digest();
		await mkdir(join(tempDir, "empty"));
		expect(await digest()).not.toBe(before);
	});

	it("differs when a file turns into a folder of the same name", async () => {
		await writeFile(join(tempDir, "swap"), "");
		const before = await digest();
		await rm(join(tempDir, "swap"));
		await mkdir(join(tempDir, "swap"));
		expect(await digest()).not.toBe(before);
	});

	it("differs for another subject", async () => {
		expect(await digest(["child"])).not.toBe(await digest(["other"]));
		expect(await digest(["a", "b"])).not.toBe(await digest(["a/b"]));
	});

	it("separates a name from the bytes that follow it", async () => {
		const first: SubtreeEntry[] = [{ rel: "a", abs: join(tempDir, ".aide"), kind: "file" }];
		const second: SubtreeEntry[] = [{ rel: "b", abs: join(tempDir, ".aide"), kind: "file" }];
		expect(await digestSubtree({ subject: [], entries: first })).not.toBe(
			await digestSubtree({ subject: [], entries: second }),
		);
	});

	it("throws when a file cannot be read", async () => {
		const entries: SubtreeEntry[] = [{ rel: "gone", abs: join(tempDir, "gone"), kind: "file" }];
		await expect(digestSubtree({ subject: [], entries })).rejects.toThrow();
	});
});
