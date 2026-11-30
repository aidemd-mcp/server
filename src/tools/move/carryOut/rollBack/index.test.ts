import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { mkdtemp, mkdir, writeFile, readFile, readdir, realpath, rm } from "node:fs/promises";
import { join } from "node:path";
import { tmpdir } from "node:os";

vi.mock("node:fs/promises", async (importOriginal) => {
	const actual = await importOriginal<typeof import("node:fs/promises")>();
	return { ...actual, rename: vi.fn(actual.rename) };
});

import * as fsp from "node:fs/promises";
import prepare from "../../prepare/index.js";
import stageEdits from "../stageEdits/index.js";
import rollBack from "./index.js";

const realFs = await vi.importActual<typeof import("node:fs/promises")>("node:fs/promises");
const renameMock = vi.mocked(fsp.rename);

let root: string;

beforeEach(async () => {
	renameMock.mockReset();
	renameMock.mockImplementation(realFs.rename);
	root = await realpath(await mkdtemp(join(tmpdir(), "aide-move-rollback-")));
	await mkdir(join(root, ".aide"), { recursive: true });
	await writeFile(join(root, ".aide", "intent.aide"), "---\napproval: proposed\n---\n");
	await mkdir(join(root, "plans", "mod"), { recursive: true });
	await writeFile(join(root, "plans", "mod", ".aide"), "---\napproval: approved\n---\n");
});

afterEach(async () => {
	await rm(root, { recursive: true, force: true });
});

/** Takes a move as far as the swapped spec, by hand, the way carryOut would have. */
async function moveHalfWay() {
	const result = await prepare({ root, from: "plans/mod", to: "fresh/moved" });
	if (result.kind !== "ready") throw new Error("expected ready");
	const plan = result.plan;
	const staging = await stageEdits({ plan });
	await mkdir(join(root, "fresh"));
	await realFs.rename(plan.fromAbs, plan.toAbs);
	const [edit] = staging.staged;
	await realFs.rename(edit!.stagedAbs, join(plan.toAbs, edit!.rel));
	return { plan, staging: { folder: staging.folder, staged: staging.staged }, swapped: [edit!] };
}

describe("rollBack", () => {
	it("undoes every step: original bytes, folder name, created folder and staging folder", async () => {
		const { plan, staging, swapped } = await moveHalfWay();

		const leftovers = await rollBack({ plan, staging, moved: true, swapped, createdFolders: [join(root, "fresh")] });

		expect(leftovers).toEqual([]);
		expect(await readdir(root)).toEqual([".aide", "plans"]);
		expect(await readdir(join(root, "plans"))).toEqual(["mod"]);
		expect(await readFile(join(root, "plans", "mod", ".aide"), "utf8")).toBe("---\napproval: approved\n---\n");
	});

	it("leaves a created folder that is no longer empty, and reports it", async () => {
		const { plan, staging, swapped } = await moveHalfWay();
		await writeFile(join(root, "fresh", "stray.txt"), "not ours");

		const leftovers = await rollBack({ plan, staging, moved: true, swapped, createdFolders: [join(root, "fresh")] });

		expect(leftovers).toEqual([`${join(root, "fresh")}, which the move created, is no longer empty and was left.`]);
		expect(await readFile(join(root, "fresh", "stray.txt"), "utf8")).toBe("not ours");
	});

	it("reports every created folder it leaves, the inner one and the outer one", async () => {
		const result = await prepare({ root, from: "plans/mod", to: "fresh/inner/moved" });
		if (result.kind !== "ready") throw new Error("expected ready");
		const plan = result.plan;
		const staging = await stageEdits({ plan });
		const outer = join(root, "fresh");
		const inner = join(outer, "inner");
		await mkdir(inner, { recursive: true });
		await writeFile(join(inner, "stray.txt"), "not ours");

		const leftovers = await rollBack({ plan, staging, moved: false, swapped: [], createdFolders: [outer, inner] });

		expect(leftovers).toEqual([
			`${inner}, which the move created, is no longer empty and was left.`,
			`${outer}, which the move created, is no longer empty and was left.`,
		]);
		expect(await readFile(join(inner, "stray.txt"), "utf8")).toBe("not ours");
	});

	it("reports a moved folder that is gone, since putting something back never tolerates a missing path", async () => {
		const { plan, staging, swapped } = await moveHalfWay();
		await rm(plan.toAbs, { recursive: true, force: true });

		const leftovers = await rollBack({ plan, staging, moved: true, swapped, createdFolders: [join(root, "fresh")] });

		expect(leftovers.some((line) => line.includes(plan.toAbs) && line.includes(plan.fromAbs))).toBe(true);
	});

	it("reports both places when the folder cannot be renamed back, and deletes nothing", async () => {
		const { plan, staging, swapped } = await moveHalfWay();
		renameMock.mockImplementation(async (from, to) => {
			if (String(from) === plan.toAbs) throw Object.assign(new Error("held"), { code: "EXDEV" });
			return realFs.rename(from, to);
		});

		const leftovers = await rollBack({ plan, staging, moved: true, swapped, createdFolders: [join(root, "fresh")] });

		expect(leftovers.some((line) => line.includes(plan.toAbs) && line.includes(plan.fromAbs))).toBe(true);
		expect(await readFile(join(plan.toAbs, ".aide"), "utf8")).toBe("---\napproval: approved\n---\n");
	});

	it("leaves the folder where it is when a file stands at the old path, keeping the file's bytes", async () => {
		const { plan, staging, swapped } = await moveHalfWay();
		await writeFile(plan.fromAbs, "a file that arrived");

		const leftovers = await rollBack({ plan, staging, moved: true, swapped, createdFolders: [join(root, "fresh")] });

		expect(await readFile(plan.fromAbs, "utf8")).toBe("a file that arrived");
		expect(await readFile(join(plan.toAbs, ".aide"), "utf8")).toBe("---\napproval: approved\n---\n");
		const line = leftovers.find((candidate) => candidate.includes(plan.toAbs) && candidate.includes(plan.fromAbs));
		expect(line).toContain("a file");
	});

	it("leaves the folder where it is when a folder holding a file stands at the old path", async () => {
		const { plan, staging, swapped } = await moveHalfWay();
		await mkdir(plan.fromAbs);
		await writeFile(join(plan.fromAbs, "kept.txt"), "inside a folder that arrived");

		const leftovers = await rollBack({ plan, staging, moved: true, swapped, createdFolders: [join(root, "fresh")] });

		expect(await readFile(join(plan.fromAbs, "kept.txt"), "utf8")).toBe("inside a folder that arrived");
		expect(await readFile(join(plan.toAbs, ".aide"), "utf8")).toBe("---\napproval: approved\n---\n");
		const line = leftovers.find((candidate) => candidate.includes(plan.toAbs) && candidate.includes(plan.fromAbs));
		expect(line).toContain("a folder");
	});

	it("checks again before every locked retry, so a file that arrives between attempts is kept", async () => {
		const { plan, staging, swapped } = await moveHalfWay();
		let attempts = 0;
		renameMock.mockImplementation(async (from, to) => {
			if (String(from) === plan.toAbs) {
				attempts += 1;
				await writeFile(plan.fromAbs, "arrived during a retry");
				throw Object.assign(new Error("locked"), { code: "EBUSY" });
			}
			return realFs.rename(from, to);
		});

		const leftovers = await rollBack({ plan, staging, moved: true, swapped, createdFolders: [join(root, "fresh")] });

		expect(attempts).toBe(1);
		expect(await readFile(plan.fromAbs, "utf8")).toBe("arrived during a retry");
		expect(leftovers.some((line) => line.includes(plan.toAbs) && line.includes(plan.fromAbs) && line.includes("a file"))).toBe(true);
	});
});
