import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { mkdir, mkdtemp, realpath, rm, symlink } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import realpathNearest from "./index.js";

let base: string;
let danglingLink = false;
let liveLink = false;

beforeAll(async () => {
	base = await realpath(await mkdtemp(join(tmpdir(), "realpath-nearest-")));
	await mkdir(join(base, "real", "inner"), { recursive: true });
	try {
		await symlink(join(base, "real"), join(base, "live"), "junction");
		liveLink = true;
	} catch {
		liveLink = false;
	}
	try {
		await mkdir(join(base, "gone"));
		await symlink(join(base, "gone"), join(base, "dangling"), "junction");
		await rm(join(base, "gone"), { recursive: true });
		danglingLink = true;
	} catch {
		danglingLink = false;
	}
});

afterAll(async () => {
	await rm(base, { recursive: true, force: true });
});

describe("realpathNearest", () => {
	it("returns the real path of an existing path", async () => {
		expect(await realpathNearest({ path: join(base, "real", "inner") })).toBe(join(base, "real", "inner"));
	});

	it("appends the missing remainder to the deepest existing ancestor", async () => {
		expect(await realpathNearest({ path: join(base, "real", "a", "b", "c") })).toBe(
			join(base, "real", "a", "b", "c"),
		);
	});

	it("follows a link on the way and keeps the missing remainder", async (context) => {
		if (!liveLink) return context.skip();
		expect(await realpathNearest({ path: join(base, "live", "new") })).toBe(join(base, "real", "new"));
	});

	it("returns null when the path is a dangling link", async (context) => {
		if (!danglingLink) return context.skip();
		expect(await realpathNearest({ path: join(base, "dangling") })).toBeNull();
	});

	it("returns null when an ancestor on the way is a dangling link", async (context) => {
		if (!danglingLink) return context.skip();
		expect(await realpathNearest({ path: join(base, "dangling", "x", "y") })).toBeNull();
	});
});
