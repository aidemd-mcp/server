import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { mkdir, mkdtemp, realpath, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import checkAncestors from "./index.js";

let root: string;

beforeEach(async () => {
	root = await realpath(await mkdtemp(join(tmpdir(), "check-ancestors-")));
});

afterEach(async () => {
	await rm(root, { recursive: true, force: true });
});

const spec = (approval: string | null) => `---\nintent: x\n${approval === null ? "" : `approval: ${approval}\n`}---\n`;

async function put(rel: string, content: string) {
	const abs = join(root, rel);
	await mkdir(dirname(abs), { recursive: true });
	await writeFile(abs, content, "utf-8");
	return abs;
}

const check = (rel: string, abs: string) => checkAncestors({ root, abs, rel });

describe("checkAncestors", () => {
	it("passes the project root spec: it is not blocked by itself", async () => {
		const abs = await put(".aide/intent.aide", spec("proposed"));
		expect(await check(".aide/intent.aide", abs)).toBeNull();
	});

	it("passes a spec under an approved root", async () => {
		await put(".aide/intent.aide", spec("approved"));
		const abs = await put("src/.aide", spec("proposed"));
		expect(await check("src/.aide", abs)).toBeNull();
	});

	it("passes when no spec exists above", async () => {
		const abs = await put("src/.aide", spec("proposed"));
		expect(await check("src/.aide", abs)).toBeNull();
	});

	it("treats a missing approval as approved", async () => {
		await put(".aide/intent.aide", spec(null));
		await put("src/.aide", spec(null));
		const abs = await put("src/a/.aide", spec("proposed"));
		expect(await check("src/a/.aide", abs)).toBeNull();
	});

	it("refuses a proposed parent, naming it", async () => {
		await put(".aide/intent.aide", spec("approved"));
		await put("src/.aide", spec("proposed"));
		const abs = await put("src/a/.aide", spec("proposed"));
		expect(await check("src/a/.aide", abs)).toEqual({
			kind: "ancestors-not-approved",
			specs: [{ path: "src/.aide", approval: "proposed" }],
		});
	});

	it("refuses a proposed grandparent under an approved parent and names it", async () => {
		await put(".aide/intent.aide", spec("approved"));
		await put("src/.aide", spec("proposed"));
		await put("src/a/.aide", spec("approved"));
		const abs = await put("src/a/b/.aide", spec("proposed"));
		expect(await check("src/a/b/.aide", abs)).toEqual({
			kind: "ancestors-not-approved",
			specs: [{ path: "src/.aide", approval: "proposed" }],
		});
	});

	it("names every unapproved ancestor, root first, including an unreadable one", async () => {
		await put(".aide/intent.aide", spec("proposed"));
		await put("src/.aide", spec("approved"));
		await put("src/a/.aide", spec("maybe"));
		const abs = await put("src/a/b/.aide", spec("proposed"));
		expect(await check("src/a/b/.aide", abs)).toEqual({
			kind: "ancestors-not-approved",
			specs: [
				{ path: ".aide/intent.aide", approval: "proposed" },
				{ path: "src/a/.aide", approval: "unreadable" },
			],
		});
	});

	it("judges an ancestor named intent.aide", async () => {
		await put(".aide/intent.aide", spec("approved"));
		await put("src/intent.aide", spec("proposed"));
		const abs = await put("src/a/.aide", spec("proposed"));
		expect(await check("src/a/.aide", abs)).toEqual({
			kind: "ancestors-not-approved",
			specs: [{ path: "src/intent.aide", approval: "proposed" }],
		});
	});
});
