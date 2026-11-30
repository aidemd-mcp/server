import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { mkdir, mkdtemp, realpath, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import checkOwnSpec from "./index.js";

let root: string;

beforeEach(async () => {
	root = await realpath(await mkdtemp(join(tmpdir(), "check-own-spec-")));
});

afterEach(async () => {
	await rm(root, { recursive: true, force: true });
});

const spec = (approval: string | null) => `---\nintent: x\n${approval === null ? "" : `approval: ${approval}\n`}---\n`;
const work = "---\nstatus: proposed\n---\n";

async function put(rel: string, content: string) {
	const abs = join(root, rel);
	await mkdir(dirname(abs), { recursive: true });
	await writeFile(abs, content, "utf-8");
	return abs;
}

describe("checkOwnSpec", () => {
	it.each(["plan", "brief"] as const)("passes a %s beside an approved spec", async (kind) => {
		await put("src/a/.aide", spec("approved"));
		const abs = await put(`src/a/${kind}.aide`, work);
		expect(await checkOwnSpec({ root, abs, kind })).toBeNull();
	});

	it("passes when the spec records no approval", async () => {
		await put("src/a/.aide", spec(null));
		const abs = await put("src/a/plan.aide", work);
		expect(await checkOwnSpec({ root, abs, kind: "plan" })).toBeNull();
	});

	it("refuses a plan beside a proposed spec, naming it relative to the root", async () => {
		await put("src/a/.aide", spec("proposed"));
		const abs = await put("src/a/plan.aide", work);
		expect(await checkOwnSpec({ root, abs, kind: "plan" })).toEqual({
			kind: "own-spec-not-approved",
			fileKind: "plan",
			spec: "src/a/.aide",
			approval: "proposed",
		});
	});

	it("refuses a brief beside an unreadable spec", async () => {
		await put("src/a/intent.aide", spec("maybe"));
		const abs = await put("src/a/brief.aide", work);
		expect(await checkOwnSpec({ root, abs, kind: "brief" })).toEqual({
			kind: "own-spec-not-approved",
			fileKind: "brief",
			spec: "src/a/intent.aide",
			approval: "unreadable",
		});
	});

	it("refuses a plan whose folder holds no spec", async () => {
		const abs = await put("src/a/plan.aide", work);
		expect(await checkOwnSpec({ root, abs, kind: "plan" })).toEqual({
			kind: "own-spec-not-approved",
			fileKind: "plan",
			spec: null,
			approval: "missing",
		});
	});

	it("judges .aide/plan.aide by .aide/intent.aide", async () => {
		await put(".aide/intent.aide", spec("proposed"));
		const abs = await put(".aide/plan.aide", work);
		expect(await checkOwnSpec({ root, abs, kind: "plan" })).toEqual({
			kind: "own-spec-not-approved",
			fileKind: "plan",
			spec: ".aide/intent.aide",
			approval: "proposed",
		});
	});

	it("does not consult ancestors: a plan under an approved spec whose parent is proposed passes", async () => {
		await put("src/.aide", spec("proposed"));
		await put("src/a/.aide", spec("approved"));
		const abs = await put("src/a/plan.aide", work);
		expect(await checkOwnSpec({ root, abs, kind: "plan" })).toBeNull();
	});
});
