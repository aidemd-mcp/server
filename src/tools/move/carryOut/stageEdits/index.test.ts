import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { mkdtemp, mkdir, writeFile, readFile, readdir, realpath, rm } from "node:fs/promises";
import { join } from "node:path";
import { tmpdir } from "node:os";

vi.mock("node:fs/promises", async (importOriginal) => {
	const actual = await importOriginal<typeof import("node:fs/promises")>();
	return { ...actual, writeFile: vi.fn(actual.writeFile) };
});

import * as fsp from "node:fs/promises";
import prepare from "../../prepare/index.js";
import stageEdits from "./index.js";

const realFs = await vi.importActual<typeof import("node:fs/promises")>("node:fs/promises");
const writeFileMock = vi.mocked(fsp.writeFile);

let root: string;

beforeEach(async () => {
	writeFileMock.mockReset();
	writeFileMock.mockImplementation(realFs.writeFile);
	root = await realpath(await mkdtemp(join(tmpdir(), "aide-move-stage-")));
	await mkdir(join(root, ".aide"), { recursive: true });
	await writeFile(join(root, ".aide", "intent.aide"), "---\napproval: proposed\n---\n");
	await mkdir(join(root, "plans", "mod", "a"), { recursive: true });
	await writeFile(join(root, "plans", "mod", ".aide"), "---\napproval: approved\n---\n");
	await writeFile(join(root, "plans", "mod", "a", ".aide"), "---\napproval: proposed\n---\n");
});

afterEach(async () => {
	await rm(root, { recursive: true, force: true });
});

async function planOf() {
	const result = await prepare({ root, from: "plans/mod", to: "plans/moved" });
	if (result.kind !== "ready") throw new Error("expected ready");
	return result.plan;
}

describe("stageEdits", () => {
	it("writes each edit's new bytes into a hidden folder beside the source, never inside it", async () => {
		const plan = await planOf();

		const staged = await stageEdits({ plan });

		expect(staged.failure).toBeNull();
		expect(staged.folder).toMatch(/[\\/]plans[\\/]\.mod\.aide-move-[0-9a-f]{8}$/);
		expect(staged.staged.map((edit) => edit.rel)).toEqual(plan.edits.map((edit) => edit.rel));
		for (const [index, edit] of staged.staged.entries()) {
			expect(await readFile(edit.stagedAbs)).toEqual(plan.edits[index]!.next);
			expect(edit.original).toEqual(plan.edits[index]!.original);
			expect(edit.next).toEqual(plan.edits[index]!.next);
		}
		expect(await readdir(join(root, "plans", "mod"))).toEqual([".aide", "a"]);
	});

	it("reports a failure without throwing and lists the file it started to write", async () => {
		const plan = await planOf();
		writeFileMock.mockRejectedValueOnce(Object.assign(new Error("disk full"), { code: "ENOSPC" }));

		const staged = await stageEdits({ plan });

		expect(staged.failure).toBe("disk full");
		expect(staged.staged).toHaveLength(1);
	});
});
