import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { mkdir, mkdtemp, realpath, rename, rm, stat, symlink } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { Identity, Work } from "../../types/index.js";
import isWorkIntact from "./index.js";

type Key = "abs" | "folder" | "held" | "copies";
const KEYS: Key[] = ["abs", "folder", "held", "copies"];
const SUBFOLDERS = ["folder", "held", "copies"] as const;

let root: string;
let work: Work;

async function identityOf(path: string): Promise<Identity> {
	const stats = await stat(path, { bigint: true });
	return { dev: stats.dev, ino: stats.ino };
}

function pathOf(key: Key): string {
	return key === "abs" ? work.abs : join(work.abs, key);
}

async function link(target: string, path: string): Promise<void> {
	try {
		await symlink(target, path, "junction");
	} catch {
		await symlink(target, path, "dir");
	}
}

beforeEach(async () => {
	root = await realpath(await mkdtemp(join(tmpdir(), "aide-discard-intact-")));
	const abs = join(root, ".mod.aide-discard-ab12cd34");
	for (const key of SUBFOLDERS) await mkdir(join(abs, key), { recursive: true });
	await mkdir(join(root, "outside"));
	work = {
		abs,
		folderAbs: join(abs, "folder"),
		heldAbs: join(abs, "held"),
		copiesAbs: join(abs, "copies"),
		identities: {
			abs: await identityOf(abs),
			folder: await identityOf(join(abs, "folder")),
			held: await identityOf(join(abs, "held")),
			copies: await identityOf(join(abs, "copies")),
		},
	};
});

afterEach(async () => {
	await rm(root, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 });
});

describe("isWorkIntact", () => {
	it("is true for the work folder alone and for every named subfolder while they are as they were made", async () => {
		expect(await isWorkIntact({ work, folders: [] })).toBe(true);
		expect(await isWorkIntact({ work, folders: ["folder", "held", "copies"] })).toBe(true);
	});

	describe.each(KEYS)("with %s changed", (key) => {
		const asked = (): ("folder" | "held" | "copies")[] => (key === "abs" ? [] : [key]);

		it("swapped for a junction: false", async () => {
			await rename(pathOf(key), join(root, "away"));
			await link(join(root, "outside"), pathOf(key));

			expect(await isWorkIntact({ work, folders: asked() })).toBe(false);
		});

		it("swapped for another real folder: false", async () => {
			await rename(pathOf(key), join(root, "away"));
			await mkdir(pathOf(key));

			expect(await isWorkIntact({ work, folders: asked() })).toBe(false);
		});

		it("removed: false", async () => {
			await rm(pathOf(key), { recursive: true });

			expect(await isWorkIntact({ work, folders: asked() })).toBe(false);
		});

		it("with a null identity: false, though the folder is there", async () => {
			const unknown: Work = { ...work, identities: { ...work.identities, [key]: null } };

			expect(await isWorkIntact({ work: unknown, folders: asked() })).toBe(false);
		});
	});

	it("only looks at the folders it is asked about: a swapped copies folder does not fail a check of held", async () => {
		await rename(work.copiesAbs, join(root, "away"));
		await link(join(root, "outside"), work.copiesAbs);

		expect(await isWorkIntact({ work, folders: ["held", "folder"] })).toBe(true);
		expect(await isWorkIntact({ work, folders: ["copies"] })).toBe(false);
	});

	it("is false for a subfolder when the work folder above it was swapped for a junction to a folder holding one of the same name", async () => {
		await mkdir(join(root, "outside/held"));
		await rename(work.abs, join(root, "away"));
		await link(join(root, "outside"), work.abs);

		expect(await isWorkIntact({ work, folders: ["held"] })).toBe(false);
	});
});
