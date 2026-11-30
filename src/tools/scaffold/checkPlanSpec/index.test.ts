import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { mkdtemp, writeFile, rm } from "node:fs/promises";
import { join } from "node:path";
import { tmpdir } from "node:os";
import checkPlanSpec from "./index.js";

let folder: string;

beforeEach(async () => {
	folder = await mkdtemp(join(tmpdir(), "aide-checkplanspec-"));
});

afterEach(async () => {
	await rm(folder, { recursive: true, force: true });
});

const check = (existing: string[]) => checkPlanSpec({ folder, directory: "src/module", existing });

describe("checkPlanSpec", () => {
	it.each([".aide", "intent.aide"])("passes an approved %s", async (name) => {
		await writeFile(join(folder, name), "---\nalignment: unreviewed\napproval: approved\n---\n");

		expect(await check([name])).toBeNull();
	});

	it("passes a spec that records no approval", async () => {
		await writeFile(join(folder, ".aide"), "---\nalignment: unreviewed\n---\n");

		expect(await check([".aide"])).toBeNull();
	});

	it("passes a spec with no frontmatter", async () => {
		await writeFile(join(folder, ".aide"), "intent spec");

		expect(await check([".aide"])).toBeNull();
	});

	it("keeps today's line when no spec exists", async () => {
		await writeFile(join(folder, "research.aide"), "Research");

		expect(await check(["research.aide"])).toBe(
			"Refused plan.aide — src/module holds no intent spec (.aide or intent.aide); write the folder's intent spec first, then scaffold the plan",
		);
	});

	it.each([".aide", "intent.aide"])("refuses a proposed %s and names it", async (name) => {
		await writeFile(join(folder, name), "---\nalignment: unreviewed\napproval: proposed\n---\n");

		expect(await check([name])).toBe(
			`Refused plan.aide — the intent spec in src/module (${name}) is still proposed; have it approved first, then scaffold the plan`,
		);
	});

	it.each([
		["a value outside the set", "---\napproval: maybe\n---\n"],
		["broken YAML", "---\napproval: [unclosed\n---\n"],
		["an unclosed block", "---\napproval: approved\n"],
	])("refuses %s as unreadable", async (_label, content) => {
		await writeFile(join(folder, ".aide"), content);

		expect(await check([".aide"])).toBe(
			"Refused plan.aide — the approval of the intent spec in src/module (.aide) cannot be read; correct it first, then scaffold the plan",
		);
	});

	it("gives the no-spec line when the listed spec has vanished", async () => {
		const result = await checkPlanSpec({ folder: join(folder, "missing"), directory: "src/module", existing: [".aide"] });

		expect(result).toContain("holds no intent spec");
	});
});
