import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { mkdir, mkdtemp, readFile, realpath, rm, stat, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import findSessionMentions from "./index.js";

const REL = "src/tools/move";
let root: string;

async function writeRecord(content: string): Promise<void> {
	await mkdir(join(root, ".aide"), { recursive: true });
	await writeFile(join(root, ".aide", "session.aide"), content);
}

async function mentionedLines(content: string): Promise<number[]> {
	await writeRecord(content);
	const mentions = await findSessionMentions({ root, rel: REL });
	if (mentions.state !== "read") throw new Error(`expected read, got ${mentions.state}`);
	return mentions.lines.map((entry) => entry.line);
}

beforeEach(async () => {
	root = await realpath(await mkdtemp(join(tmpdir(), "move-session-")));
});

afterEach(async () => {
	await rm(root, { recursive: true, force: true });
});

describe("findSessionMentions", () => {
	it.each([
		["the path alone", "src/tools/move"],
		["backticks", "see `src/tools/move` now"],
		["a child path", "src/tools/move/index.ts"],
		["a sentence end", "Planned in src/tools/move."],
		["backslashes", "src\\tools\\move"],
		["a leading ./", "at ./src/tools/move today"],
		["a trailing comma", "src/tools/move, src/other"],
	])("matches %s", async (_label, line) => {
		expect(await mentionedLines(`first\n${line}\n`)).toEqual([2]);
	});

	it.each([
		["a longer sibling name", "src/tools/moved"],
		["a prefixed word", "xsrc/tools/move"],
		["a dashed continuation", "src/tools/move-two"],
		["a dotted name", "src/tools/move.test"],
		["an absolute path", "/src/tools/move"],
		["a path with a leading dot name", "x.src/tools/move"],
		["another case", "SRC/tools/move"],
	])("does not match %s", async (_label, line) => {
		expect(await mentionedLines(`${line}\n`)).toEqual([]);
	});

	it("lists a line once when the path appears twice on it, with an excerpt of at most 160 characters around the first match", async () => {
		const line = `${"a ".repeat(120)}src/tools/move and src/tools/move ${"b ".repeat(120)}`;
		await writeRecord(`one\n${line}\n`);
		const mentions = await findSessionMentions({ root, rel: REL });
		if (mentions.state !== "read") throw new Error("expected read");
		expect(mentions.lines).toHaveLength(1);
		expect(mentions.lines[0].line).toBe(2);
		expect(mentions.lines[0].excerpt.length).toBeLessThanOrEqual(160);
		expect(mentions.lines[0].excerpt).toContain("src/tools/move");
	});

	it("keeps a short line whole as its excerpt", async () => {
		await writeRecord("see src/tools/move\r\n");
		const mentions = await findSessionMentions({ root, rel: REL });
		expect(mentions).toEqual({ state: "read", lines: [{ line: 1, excerpt: "see src/tools/move" }] });
	});

	it("reports no lines for a record that never names the path", async () => {
		expect(await mentionedLines("nothing here\n")).toEqual([]);
	});

	it("is absent when there is no record", async () => {
		expect(await findSessionMentions({ root, rel: REL })).toEqual({ state: "absent" });
	});

	it("is unreadable when the record cannot be read", async () => {
		await mkdir(join(root, ".aide", "session.aide"), { recursive: true });
		expect(await findSessionMentions({ root, rel: REL })).toEqual({ state: "unreadable" });
	});

	it("leaves the record's bytes and modification time unchanged", async () => {
		await writeRecord("src/tools/move\n");
		const path = join(root, ".aide", "session.aide");
		const before = { bytes: await readFile(path), mtime: (await stat(path)).mtimeMs };
		await findSessionMentions({ root, rel: REL });
		expect(await readFile(path)).toEqual(before.bytes);
		expect((await stat(path)).mtimeMs).toBe(before.mtime);
	});
});
