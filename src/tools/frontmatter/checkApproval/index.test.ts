import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { mkdir, mkdtemp, realpath, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import checkApproval from "./index.js";

let root: string;

beforeEach(async () => {
	root = await realpath(await mkdtemp(join(tmpdir(), "check-approval-")));
});

afterEach(async () => {
	await rm(root, { recursive: true, force: true });
});

async function put(rel: string, content: string) {
	const abs = join(root, rel);
	await mkdir(dirname(abs), { recursive: true });
	await writeFile(abs, content, "utf-8");
	return abs;
}

const spec = (approval: string) => `---\nintent: x\napproval: ${approval}\n---\n`;
const work = "---\nstatus: proposed\n---\n";

describe("checkApproval", () => {
	it("routes an intent spec to the ancestor check", async () => {
		await put("src/.aide", spec("proposed"));
		const abs = await put("src/a/.aide", spec("proposed"));
		expect(await checkApproval({ root, abs, rel: "src/a/.aide", kind: "intent-spec" })).toEqual({
			kind: "ancestors-not-approved",
			specs: [{ path: "src/.aide", approval: "proposed" }],
		});
	});

	it.each(["plan", "brief"] as const)("routes a %s to its own spec", async (kind) => {
		await put("src/a/.aide", spec("proposed"));
		const abs = await put(`src/a/${kind}.aide`, work);
		expect(await checkApproval({ root, abs, rel: `src/a/${kind}.aide`, kind })).toEqual({
			kind: "own-spec-not-approved",
			fileKind: kind,
			spec: "src/a/.aide",
			approval: "proposed",
		});
	});

	it("lets a todo list through without any spec", async () => {
		const abs = await put("src/a/todo.aide", work);
		expect(await checkApproval({ root, abs, rel: "src/a/todo.aide", kind: "todo" })).toBeNull();
	});
});
