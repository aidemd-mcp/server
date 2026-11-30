import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { mkdir, mkdtemp, realpath, rm, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import resolveInsideProject from "./index.js";

let base: string;
let root: string;
let outside: string;
let linkToOutside = false;
let danglingLink = false;

async function tryLink(target: string, path: string): Promise<boolean> {
	try {
		await symlink(target, path, "junction");
		return true;
	} catch {
		return false;
	}
}

beforeAll(async () => {
	base = await realpath(await mkdtemp(join(tmpdir(), "resolve-inside-")));
	root = join(base, "project");
	outside = join(base, "elsewhere");
	await mkdir(join(root, "src", "deep"), { recursive: true });
	await mkdir(outside, { recursive: true });
	await writeFile(join(root, "src", "file.txt"), "x");
	linkToOutside = await tryLink(outside, join(root, "escape"));
	const gone = join(base, "gone");
	await mkdir(gone);
	danglingLink = await tryLink(gone, join(root, "dangling"));
	await rm(gone, { recursive: true });
});

afterAll(async () => {
	await rm(base, { recursive: true, force: true });
});

describe("resolveInsideProject", () => {
	it("resolves a file inside the root", async () => {
		const result = await resolveInsideProject({ root, path: "src/file.txt" });
		expect(result).toEqual({ kind: "ok", root, abs: join(root, "src", "file.txt"), rel: "src/file.txt" });
	});

	it("resolves a folder inside the root", async () => {
		const result = await resolveInsideProject({ root, path: "src/deep" });
		expect(result).toEqual({ kind: "ok", root, abs: join(root, "src", "deep"), rel: "src/deep" });
	});

	it("resolves the root itself to a dot", async () => {
		const result = await resolveInsideProject({ root, path: "." });
		expect(result).toEqual({ kind: "ok", root, abs: root, rel: "." });
	});

	it("resolves an absolute path inside the root", async () => {
		const result = await resolveInsideProject({ root, path: join(root, "src") });
		expect(result).toEqual({ kind: "ok", root, abs: join(root, "src"), rel: "src" });
	});

	it("reports a relative path that climbs out as outside", async () => {
		const result = await resolveInsideProject({ root, path: "../elsewhere" });
		expect(result).toEqual({ kind: "outside" });
	});

	it("reports an absolute path outside the root as outside", async () => {
		const result = await resolveInsideProject({ root, path: outside });
		expect(result).toEqual({ kind: "outside" });
	});

	it("reports a link that leads outside as outside", async (context) => {
		if (!linkToOutside) return context.skip();
		const result = await resolveInsideProject({ root, path: "escape" });
		expect(result).toEqual({ kind: "outside" });
	});

	it("reports a missing path several levels deep with its place inside the root", async () => {
		const result = await resolveInsideProject({ root, path: "src/new/a/b" });
		expect(result).toEqual({
			kind: "missing",
			location: { root, abs: join(root, "src", "new", "a", "b"), rel: "src/new/a/b" },
		});
	});

	it("reports a missing path outside the project with no location", async () => {
		const result = await resolveInsideProject({ root, path: resolve(outside, "nope", "deeper") });
		expect(result).toEqual({ kind: "missing", location: null });
	});

	it("reports a missing path under a link that leads outside with no location", async (context) => {
		if (!linkToOutside) return context.skip();
		const result = await resolveInsideProject({ root, path: "escape/nope" });
		expect(result).toEqual({ kind: "missing", location: null });
	});

	it("reports a dangling link as missing with no location", async (context) => {
		if (!danglingLink) return context.skip();
		const result = await resolveInsideProject({ root, path: "dangling" });
		expect(result).toEqual({ kind: "missing", location: null });
	});

	it("reports a path under a dangling link as missing with no location", async (context) => {
		if (!danglingLink) return context.skip();
		const result = await resolveInsideProject({ root, path: "dangling/child" });
		expect(result).toEqual({ kind: "missing", location: null });
	});
});
