import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { mkdtemp, mkdir, writeFile, realpath, rm, rename } from "node:fs/promises";
import { join } from "node:path";
import { tmpdir } from "node:os";
import prepare from "../../prepare/index.js";
import checkFolder from "./index.js";

let root: string;

beforeEach(async () => {
	root = await realpath(await mkdtemp(join(tmpdir(), "aide-move-check-")));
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

describe("checkFolder", () => {
	it("is null for the folder exactly as planned, edited or not", async () => {
		const plan = await planOf();
		expect(await checkFolder({ dir: plan.fromAbs, plan, edited: false })).toBeNull();
		for (const edit of plan.edits) await writeFile(join(plan.fromAbs, edit.rel), edit.next);
		expect(await checkFolder({ dir: plan.fromAbs, plan, edited: true })).toBeNull();
	});

	it("names the spec whose bytes are not the ones asked for", async () => {
		const plan = await planOf();
		expect(await checkFolder({ dir: plan.fromAbs, plan, edited: true })).toBe(
			"plans/mod/.aide no longer holds the bytes that were planned.",
		);
		await writeFile(join(plan.fromAbs, "a", ".aide"), "---\napproval: proposed\n---\nchanged\n");
		expect(await checkFolder({ dir: plan.fromAbs, plan, edited: false })).toBe(
			"plans/mod/a/.aide no longer holds the bytes that were planned.",
		);
	});

	it("names a blocker that appeared by its project path", async () => {
		const plan = await planOf();
		await writeFile(join(plan.fromAbs, "a", "index.ts"), "x");
		expect(await checkFolder({ dir: plan.fromAbs, plan, edited: false })).toContain("plans/mod/a/index.ts");
	});

	it("names a new spec, a missing entry and an entry that changed kind", async () => {
		const plan = await planOf();
		await mkdir(join(plan.fromAbs, "a", "n"));
		await writeFile(join(plan.fromAbs, "a", "n", ".aide"), "---\napproval: proposed\n---\n");
		expect(await checkFolder({ dir: plan.fromAbs, plan, edited: false })).toBe(
			"plans/mod/a/n was not there when the move was previewed.",
		);
		await rm(join(plan.fromAbs, "a", "n"), { recursive: true });

		await rm(join(plan.fromAbs, "a", ".aide"));
		expect(await checkFolder({ dir: plan.fromAbs, plan, edited: false })).toBe("plans/mod/a/.aide is no longer there.");

		await mkdir(join(plan.fromAbs, "a", ".aide"));
		expect(await checkFolder({ dir: plan.fromAbs, plan, edited: false })).toContain("plans/mod/a/.aide");
	});

	it("labels the new place by its own project path", async () => {
		const plan = await planOf();
		await rename(plan.fromAbs, plan.toAbs);
		expect(await checkFolder({ dir: plan.toAbs, plan, edited: false })).toBeNull();
		await writeFile(join(plan.toAbs, "main.py"), "x");
		expect(await checkFolder({ dir: plan.toAbs, plan, edited: false })).toContain("plans/moved/main.py");
	});
});
