import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { mkdtemp, mkdir, readFile, readdir, rm, stat, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { UpgradeFileResult } from "@/types/index.js";
import removeRetiredFiles from "./index.js";

let root: string;
let aideDir: string;
let commandsDir: string;

function makeResult(
	name: string,
	status: UpgradeFileResult["status"],
): UpgradeFileResult {
	return {
		name: `.claude/commands/aide/${name}`,
		filePath: join(aideDir, name),
		status,
		category: "retired",
	};
}

async function exists(path: string): Promise<boolean> {
	try {
		await stat(path);
		return true;
	} catch {
		return false;
	}
}

beforeEach(async () => {
	root = await mkdtemp(join(tmpdir(), "remove-retired-"));
	commandsDir = join(root, ".claude", "commands");
	aideDir = join(commandsDir, "aide");
	await mkdir(aideDir, { recursive: true });
});

afterEach(async () => {
	await rm(root, { recursive: true, force: true });
});

describe("removeRetiredFiles", () => {
	it("removes a retired file and reports removed", async () => {
		await writeFile(join(aideDir, "align.md"), "released", "utf-8");

		const [result] = await removeRetiredFiles([makeResult("align.md", "retired")]);

		expect(result.status).toBe("removed");
		expect(await exists(join(aideDir, "align.md"))).toBe(false);
	});

	it("keeps an edited file byte-identical and reports edited", async () => {
		await writeFile(join(aideDir, "build.md"), "my edits\r\n", "utf-8");

		const [result] = await removeRetiredFiles([makeResult("build.md", "edited")]);

		expect(result.status).toBe("edited");
		expect(await readFile(join(aideDir, "build.md"), "utf-8")).toBe("my edits\r\n");
	});

	it("leaves a user file in the same folder untouched, so aide/ stays", async () => {
		await writeFile(join(aideDir, "align.md"), "released", "utf-8");
		await writeFile(join(aideDir, "mine.md"), "user command", "utf-8");

		await removeRetiredFiles([makeResult("align.md", "retired")]);

		expect(await readFile(join(aideDir, "mine.md"), "utf-8")).toBe("user command");
		expect(await exists(aideDir)).toBe(true);
	});

	it("keeps aide/ when an edited file remains in it", async () => {
		await writeFile(join(aideDir, "align.md"), "released", "utf-8");
		await writeFile(join(aideDir, "build.md"), "my edits", "utf-8");

		await removeRetiredFiles([
			makeResult("align.md", "retired"),
			makeResult("build.md", "edited"),
		]);

		expect(await readdir(aideDir)).toEqual(["build.md"]);
	});

	it("removes aide/ when it ends empty", async () => {
		await writeFile(join(aideDir, "align.md"), "released", "utf-8");
		await writeFile(join(aideDir, "brain.md"), "released", "utf-8");

		await removeRetiredFiles([
			makeResult("align.md", "retired"),
			makeResult("brain.md", "retired"),
		]);

		expect(await exists(aideDir)).toBe(false);
	});

	it("never removes the command folder even when it is left empty", async () => {
		await writeFile(join(aideDir, "align.md"), "released", "utf-8");

		await removeRetiredFiles([makeResult("align.md", "retired")]);

		expect(await exists(aideDir)).toBe(false);
		expect(await exists(commandsDir)).toBe(true);
		expect(await readdir(commandsDir)).toEqual([]);
	});

	it("reports removed for a retired file that is already absent", async () => {
		const [result] = await removeRetiredFiles([makeResult("align.md", "retired")]);

		expect(result.status).toBe("removed");
	});

	it("returns results in input order and passes other statuses through", async () => {
		await writeFile(join(aideDir, "align.md"), "released", "utf-8");
		await writeFile(join(aideDir, "build.md"), "my edits", "utf-8");
		const other = makeResult("fix.md", "malformed");

		const results = await removeRetiredFiles([
			makeResult("build.md", "edited"),
			other,
			makeResult("align.md", "retired"),
		]);

		expect(results.map((r) => [r.name, r.status])).toEqual([
			[".claude/commands/aide/build.md", "edited"],
			[".claude/commands/aide/fix.md", "malformed"],
			[".claude/commands/aide/align.md", "removed"],
		]);
		expect(results[1]).toBe(other);
	});
});
