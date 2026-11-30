import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { mkdtemp, mkdir, writeFile, rm, symlink } from "node:fs/promises";
import * as fsPromises from "node:fs/promises";
import { join } from "node:path";
import { tmpdir } from "node:os";
import listSubtree from "./index.js";

vi.mock("node:fs/promises", async (importOriginal) => {
	const actual = await importOriginal<typeof import("node:fs/promises")>();
	return { ...actual, readdir: vi.fn(actual.readdir) };
});

let tempDir: string;
const { readdir: realReaddir } = await vi.importActual<typeof import("node:fs/promises")>("node:fs/promises");

beforeEach(async () => {
	vi.mocked(fsPromises.readdir).mockImplementation(realReaddir as never);
	tempDir = await mkdtemp(join(tmpdir(), "aide-subtree-"));
});

afterEach(async () => {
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

describe("listSubtree", () => {
	it("returns nothing for an empty folder", async () => {
		expect(await listSubtree({ dir: tempDir })).toEqual([]);
	});

	it("lists nested entries depth first, a folder before its contents", async () => {
		await mkdir(join(tempDir, "a", "b"), { recursive: true });
		await writeFile(join(tempDir, "a", "b", "deep.txt"), "x");
		await writeFile(join(tempDir, "a", "one.txt"), "x");
		await writeFile(join(tempDir, "z.txt"), "x");

		const entries = await listSubtree({ dir: tempDir });

		expect(entries.map((entry) => [entry.rel, entry.kind])).toEqual([
			["a", "folder"],
			["a/b", "folder"],
			["a/b/deep.txt", "file"],
			["a/one.txt", "file"],
			["z.txt", "file"],
		]);
		expect(entries[0]!.abs).toBe(join(tempDir, "a"));
	});

	it("lists hidden, build and dependency entries", async () => {
		await mkdir(join(tempDir, "node_modules", "pkg"), { recursive: true });
		await mkdir(join(tempDir, "dist"));
		await mkdir(join(tempDir, ".git"));
		await writeFile(join(tempDir, ".hidden"), "x");

		const rels = (await listSubtree({ dir: tempDir })).map((entry) => entry.rel);

		expect(rels).toEqual([".git", ".hidden", "dist", "node_modules", "node_modules/pkg"]);
	});

	it("reports a link without following it", async () => {
		const outside = await mkdtemp(join(tmpdir(), "aide-subtree-out-"));
		try {
			await writeFile(join(outside, "secret.txt"), "x");
			if (!(await tryLink(outside, join(tempDir, "linked")))) return;

			const entries = await listSubtree({ dir: tempDir });

			expect(entries.map((entry) => [entry.rel, entry.kind])).toEqual([["linked", "link"]]);
		} finally {
			await rm(outside, { recursive: true, force: true });
		}
	});

	it("returns the single unreadable '.' entry for a missing dir", async () => {
		const entries = await listSubtree({ dir: join(tempDir, "missing") });

		expect(entries).toHaveLength(1);
		expect(entries[0]).toMatchObject({ rel: ".", kind: "unreadable", abs: join(tempDir, "missing") });
	});

	it("marks a folder that cannot be listed unreadable in place of folder", async () => {
		await mkdir(join(tempDir, "locked"));
		await mkdir(join(tempDir, "open"));
		await writeFile(join(tempDir, "open", "f.txt"), "x");
		const readdirMock = fsPromises.readdir as unknown as ReturnType<typeof vi.fn>;
		readdirMock.mockImplementation(async (path: string, options: never) => {
			if (path === join(tempDir, "locked")) throw new Error("EACCES: denied");
			return realReaddir(path, options as never);
		});

		const entries = await listSubtree({ dir: tempDir });

		expect(entries.map((entry) => [entry.rel, entry.kind])).toEqual([
			["locked", "unreadable"],
			["open", "folder"],
			["open/f.txt", "file"],
		]);
		expect(entries[0]).toMatchObject({ error: "EACCES: denied" });
	});

	it("orders siblings by code point and gives equal listings for one state", async () => {
		for (const name of ["b", "C", "a", "_", "é", "10", "2"]) await writeFile(join(tempDir, name), "x");

		const first = await listSubtree({ dir: tempDir });
		const second = await listSubtree({ dir: tempDir });

		expect(first.map((entry) => entry.rel)).toEqual(["10", "2", "C", "_", "a", "b", "é"]);
		expect(second).toEqual(first);
	});
});
