import { mkdtemp, mkdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("node:fs/promises", async (importOriginal) => {
	const actual = await importOriginal<typeof import("node:fs/promises")>();
	return { ...actual, readFile: vi.fn(actual.readFile) };
});

import * as fs from "node:fs/promises";
import listAncestorSpecs from "./index.js";

const readFileMock = fs.readFile as unknown as ReturnType<typeof vi.fn>;

let root: string;

beforeEach(async () => {
	const actual = await vi.importActual<typeof import("node:fs/promises")>("node:fs/promises");
	readFileMock.mockImplementation(actual.readFile as never);
	root = (await mkdtemp(join(tmpdir(), "ancestor-specs-"))).replace(/\\/g, "/");
});

afterEach(async () => {
	await rm(root, { recursive: true, force: true });
});

async function put(rel: string, content: string): Promise<void> {
	const abs = join(root, rel);
	await mkdir(join(abs, ".."), { recursive: true });
	await writeFile(abs, content);
}

describe("listAncestorSpecs", () => {
	it("lists specs root first, excluding the target's own folder", async () => {
		await put(".aide/intent.aide", "root");
		await put("a/.aide", "a");
		await put("a/b/.aide", "b");
		await put("a/b/c/.aide", "c, the target's own");
		const specs = await listAncestorSpecs({ root, target: `${root}/a/b/c` });
		expect(specs.map((s) => [s.relativePath, s.content])).toEqual([
			[".aide/intent.aide", "root"],
			["a/.aide", "a"],
			["a/b/.aide", "b"],
		]);
	});

	it("skips levels without a spec", async () => {
		await put(".aide/intent.aide", "root");
		await put("a/b/.aide", "b");
		const specs = await listAncestorSpecs({ root, target: `${root}/a/b/c` });
		expect(specs.map((s) => s.relativePath)).toEqual([".aide/intent.aide", "a/b/.aide"]);
	});

	it("falls back to intent.aide at a non-root level", async () => {
		await put("a/intent.aide", "a");
		const specs = await listAncestorSpecs({ root, target: `${root}/a/b` });
		expect(specs.map((s) => s.relativePath)).toEqual(["a/intent.aide"]);
	});

	it("does not treat a .aide folder at a non-root level as a spec", async () => {
		await mkdir(join(root, "a", ".aide"), { recursive: true });
		const specs = await listAncestorSpecs({ root, target: `${root}/a/b` });
		expect(specs).toEqual([]);
	});

	it("returns nothing when the target is the root", async () => {
		await put(".aide/intent.aide", "root");
		expect(await listAncestorSpecs({ root, target: root })).toEqual([]);
	});

	it("works when the target is not on disk", async () => {
		await put(".aide/intent.aide", "root");
		const specs = await listAncestorSpecs({ root, target: `${root}/x/y/z` });
		expect(specs.map((s) => s.relativePath)).toEqual([".aide/intent.aide"]);
	});

	it("takes the root spec from .aide/intent.aide only", async () => {
		await put(".aide", "a file named .aide at the root");
		await put("intent.aide", "intent.aide at the root");
		expect(await listAncestorSpecs({ root, target: `${root}/a` })).toEqual([]);
	});

	it("lists an unreadable spec with content null", async () => {
		await put(".aide/intent.aide", "root");
		await put("a/.aide", "a");
		readFileMock.mockImplementation((async (path: string) => {
			if (String(path).replace(/\\/g, "/").endsWith("a/.aide")) throw Object.assign(new Error("denied"), { code: "EACCES" });
			if (String(path).replace(/\\/g, "/").endsWith(".aide/intent.aide")) return "root";
			throw Object.assign(new Error("absent"), { code: "ENOENT" });
		}) as never);
		const specs = await listAncestorSpecs({ root, target: `${root}/a/b` });
		expect(specs.map((s) => [s.relativePath, s.content])).toEqual([
			[".aide/intent.aide", "root"],
			["a/.aide", null],
		]);
	});

	it("lists an unreadable root spec with content null", async () => {
		await put(".aide/intent.aide", "root");
		readFileMock.mockRejectedValue(Object.assign(new Error("denied"), { code: "EPERM" }));
		const specs = await listAncestorSpecs({ root, target: `${root}/a` });
		expect(specs.map((s) => [s.relativePath, s.content])).toEqual([[".aide/intent.aide", null]]);
	});

	it("returns the root spec itself when the target is the project's .aide folder", async () => {
		await put(".aide/intent.aide", "root");
		const specs = await listAncestorSpecs({ root, target: `${root}/.aide` });
		expect(specs.map((s) => [s.relativePath, s.content])).toEqual([[".aide/intent.aide", "root"]]);
	});
});
