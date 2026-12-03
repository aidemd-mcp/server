import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { mkdtemp, mkdir, readdir, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { FrameworkConfig, RetiredRecord } from "@/types/index.js";

vi.mock("../buildVersionsMeta/readRetiredRecord/index.js", () => ({
	default: vi.fn(),
}));

import readRetiredRecord from "../buildVersionsMeta/readRetiredRecord/index.js";
import fingerprintRetiredFile from "../buildVersionsMeta/fingerprintRetiredFile/index.js";
import checkRetiredFiles from "./index.js";

const mockReadRetiredRecord = readRetiredRecord as ReturnType<typeof vi.fn>;

const RELEASED = "# align\n\nReleased body.\n";
const ALIGN_REPO_PATH = ".claude/commands/aide/align.md";

function makeConfig(commandDir: string): FrameworkConfig {
	return {
		framework: commandDir.startsWith(".cursor") ? "cursor" : "claude",
		configPath: "CLAUDE.md",
		commandDir,
		mcpConfigPath: ".mcp.json",
		docHubDir: ".aide/docs",
		agentDir: ".claude/agents",
		skillDir: ".claude/skills",
	};
}

function makeRecord(): RetiredRecord {
	return { [ALIGN_REPO_PATH]: [fingerprintRetiredFile(RELEASED)] };
}

async function writeHostFile(root: string, relPath: string, text: string): Promise<string> {
	const full = join(root, relPath);
	await mkdir(join(full, ".."), { recursive: true });
	await writeFile(full, text, "utf-8");
	return full;
}

async function snapshot(root: string, dir: string): Promise<string[]> {
	return (await readdir(join(root, dir), { recursive: true })).sort();
}

let root: string;

beforeEach(async () => {
	vi.clearAllMocks();
	mockReadRetiredRecord.mockReturnValue(makeRecord());
	root = await mkdtemp(join(tmpdir(), "aide-retired-"));
});

afterEach(async () => {
	await rm(root, { recursive: true, force: true });
});

describe("checkRetiredFiles", () => {
	it("yields no result for a file that is absent", async () => {
		const results = await checkRetiredFiles({ projectRoot: root, config: makeConfig(".claude/commands") });
		expect(results).toEqual([]);
	});

	it("reports a file equal to a released version as retired", async () => {
		const filePath = await writeHostFile(root, ".claude/commands/aide/align.md", RELEASED);

		const results = await checkRetiredFiles({ projectRoot: root, config: makeConfig(".claude/commands") });

		expect(results).toEqual([
			{
				name: ".claude/commands/aide/align.md",
				filePath,
				status: "retired",
				category: "retired",
			},
		]);
	});

	it("reports the CRLF copy of a released version as retired", async () => {
		await writeHostFile(root, ".claude/commands/aide/align.md", RELEASED.replace(/\n/g, "\r\n"));

		const results = await checkRetiredFiles({ projectRoot: root, config: makeConfig(".claude/commands") });

		expect(results.map((r) => r.status)).toEqual(["retired"]);
	});

	it("reports a changed file as edited", async () => {
		await writeHostFile(root, ".claude/commands/aide/align.md", `${RELEASED}my own line\n`);

		const results = await checkRetiredFiles({ projectRoot: root, config: makeConfig(".claude/commands") });

		expect(results.map((r) => r.status)).toEqual(["edited"]);
	});

	it("never lists a user file beside the retired ones", async () => {
		await writeHostFile(root, ".claude/commands/aide/align.md", RELEASED);
		await writeHostFile(root, ".claude/commands/aide/mine.md", "# mine\n");
		await writeHostFile(root, ".claude/commands/deploy.md", "# deploy\n");

		const results = await checkRetiredFiles({ projectRoot: root, config: makeConfig(".claude/commands") });

		expect(results.map((r) => r.name)).toEqual([".claude/commands/aide/align.md"]);
	});

	it("resolves a Cursor config under .cursor/commands", async () => {
		const filePath = await writeHostFile(root, ".cursor/commands/aide/align.md", RELEASED);

		const results = await checkRetiredFiles({ projectRoot: root, config: makeConfig(".cursor/commands") });

		expect(results).toEqual([
			{
				name: ".cursor/commands/aide/align.md",
				filePath,
				status: "retired",
				category: "retired",
			},
		]);
	});

	it("carries no canonicalContent on any result", async () => {
		await writeHostFile(root, ".claude/commands/aide/align.md", RELEASED);
		await writeHostFile(root, ".claude/commands/aide/build.md", "# edited build\n");

		const results = await checkRetiredFiles({ projectRoot: root, config: makeConfig(".claude/commands") });

		expect(results).toHaveLength(2);
		for (const result of results) expect(result).not.toHaveProperty("canonicalContent");
	});

	it("leaves the directory contents unchanged", async () => {
		await writeHostFile(root, ".claude/commands/aide/align.md", RELEASED);
		await writeHostFile(root, ".claude/commands/deploy.md", "# deploy\n");
		const before = await snapshot(root, ".claude");

		await checkRetiredFiles({ projectRoot: root, config: makeConfig(".claude/commands") });

		expect(await snapshot(root, ".claude")).toEqual(before);
		expect(await readFile(join(root, ".claude/commands/aide/align.md"), "utf-8")).toBe(RELEASED);
	});

	it("reads every present file as edited when the record is empty", async () => {
		mockReadRetiredRecord.mockReturnValue({});
		await writeHostFile(root, ".claude/commands/aide/align.md", RELEASED);
		await writeHostFile(root, ".claude/commands/aide/spec.md", "# spec\n");

		const results = await checkRetiredFiles({ projectRoot: root, config: makeConfig(".claude/commands") });

		expect(results.map((r) => r.status)).toEqual(["edited", "edited"]);
	});

	it("follows registry order, not disk order", async () => {
		await writeHostFile(root, ".claude/commands/aide/upgrade.md", "# u\n");
		await writeHostFile(root, ".claude/commands/aide/align.md", "# a\n");

		const results = await checkRetiredFiles({ projectRoot: root, config: makeConfig(".claude/commands") });

		expect(results.map((r) => r.name)).toEqual([
			".claude/commands/aide/align.md",
			".claude/commands/aide/upgrade.md",
		]);
	});

	it("re-throws a read error that is not ENOENT", async () => {
		// A directory where the file should be makes readFile fail with EISDIR.
		await mkdir(join(root, ".claude/commands/aide/align.md"), { recursive: true });

		await expect(
			checkRetiredFiles({ projectRoot: root, config: makeConfig(".claude/commands") }),
		).rejects.toThrow();
	});
});
