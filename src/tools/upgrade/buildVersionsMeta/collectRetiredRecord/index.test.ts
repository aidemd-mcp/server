import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { execFileSync } from "node:child_process";
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

vi.mock("../retiredFiles/index.js", () => ({
	default: [{ repoPath: "cmd/a.md", hostDir: "commandDir", hostPath: "aide/a.md" }],
}));

import collectRetiredRecord from "./index.js";
import fingerprintRetiredFile from "../fingerprintRetiredFile/index.js";

let repo: string;

function git(...args: string[]): void {
	execFileSync("git", ["-c", "user.name=t", "-c", "user.email=t@t", "-c", "commit.gpgsign=false", "-c", "tag.gpgsign=false", ...args], {
		cwd: repo,
		stdio: "pipe",
	});
}

function commitFile(content: string | null, tag: string): void {
	mkdirSync(join(repo, "cmd"), { recursive: true });
	if (content !== null) writeFileSync(join(repo, "cmd/a.md"), content);
	writeFileSync(join(repo, "marker.txt"), tag);
	git("add", "-A");
	git("commit", "-m", tag);
	git("tag", tag);
}

beforeEach(() => {
	repo = mkdtempSync(join(tmpdir(), "retired-record-"));
	git("init", "-q");
	git("config", "core.autocrlf", "false");
});

afterEach(() => {
	rmSync(repo, { recursive: true, force: true });
});

describe("collectRetiredRecord", () => {
	it("returns two sorted fingerprints for two tags with different content", async () => {
		commitFile("one\n", "v1.0.0");
		commitFile("two\n", "v1.1.0");

		const record = await collectRetiredRecord(repo);

		const expected = [fingerprintRetiredFile("one\n"), fingerprintRetiredFile("two\n")].sort();
		expect(record).toEqual({ "cmd/a.md": expected });
	});

	it("returns one fingerprint for two tags with identical content", async () => {
		commitFile("same\n", "v1.0.0");
		commitFile("same\n", "v1.1.0");

		const record = await collectRetiredRecord(repo);

		expect(record["cmd/a.md"]).toEqual([fingerprintRetiredFile("same\n")]);
	});

	it("returns one fingerprint when the same text is CRLF in one tag and LF in another", async () => {
		commitFile("line one\r\nline two\r\n", "v1.0.0");
		commitFile("line one\nline two\n", "v1.1.0");

		const record = await collectRetiredRecord(repo);

		expect(record["cmd/a.md"]).toHaveLength(1);
	});

	it("skips a tag that does not have the file", async () => {
		commitFile(null, "v0.9.0");
		commitFile("here\n", "v1.0.0");

		const record = await collectRetiredRecord(repo);

		expect(record["cmd/a.md"]).toEqual([fingerprintRetiredFile("here\n")]);
	});

	it("ignores tags that do not start with v", async () => {
		commitFile("old\n", "v1.0.0");
		commitFile("newer\n", "nightly");

		const record = await collectRetiredRecord(repo);

		expect(record["cmd/a.md"]).toEqual([fingerprintRetiredFile("old\n")]);
	});

	it("rejects with the no-tags message when there are no v* tags", async () => {
		commitFile("x\n", "nightly");

		await expect(collectRetiredRecord(repo)).rejects.toThrow(
			"build-versions: no release tags found — the retired-file record needs them (fetch the tags)",
		);
	});

	it("rejects naming the repoPath when an entry is in no tag", async () => {
		commitFile(null, "v1.0.0");

		await expect(collectRetiredRecord(repo)).rejects.toThrow(
			"build-versions: retired file cmd/a.md is in no release tag",
		);
	});
});
