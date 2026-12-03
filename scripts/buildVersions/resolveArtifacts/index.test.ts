import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import resolveArtifacts from "./index.js";

let repoRoot: string;

function git(...args: string[]): void {
	execFileSync("git", args, { cwd: repoRoot, stdio: "ignore" });
}

beforeEach(() => {
	repoRoot = mkdtempSync(join(tmpdir(), "resolve-artifacts-"));
	git("init", "-q");
	git("config", "user.email", "test@example.com");
	git("config", "user.name", "test");
	git("config", "commit.gpgsign", "false");
	mkdirSync(join(repoRoot, "docs"));
	writeFileSync(join(repoRoot, "docs", "tracked.md"), "one\n");
	git("add", ".");
	git("commit", "-q", "-m", "first");
	writeFileSync(join(repoRoot, "docs", "tracked.md"), "two\n");
	git("commit", "-q", "-am", "second");
	writeFileSync(join(repoRoot, "docs", "untracked.md"), "new\n");
});

afterEach(() => {
	rmSync(repoRoot, { recursive: true, force: true });
});

describe("resolveArtifacts", () => {
	it("resolves a tracked artifact with its latest and previous commit", async () => {
		const { resolved, unresolved } = await resolveArtifacts(repoRoot, [
			{ slug: "docs/tracked", repoPath: "docs/tracked.md" },
		]);

		expect(unresolved).toEqual([]);
		expect(resolved["docs/tracked"].sourceCommit).toMatch(/^[0-9a-f]{7}$/);
		expect(resolved["docs/tracked"].previousCommit).toMatch(/^[0-9a-f]{7}$/);
		expect(resolved["docs/tracked"].previousCommit).not.toBe(
			resolved["docs/tracked"].sourceCommit,
		);
	});

	it("reports an untracked file as unresolved with its slug, path and reason", async () => {
		const { resolved, unresolved } = await resolveArtifacts(repoRoot, [
			{ slug: "docs/untracked", repoPath: "docs/untracked.md" },
		]);

		expect(resolved).toEqual({});
		expect(unresolved).toHaveLength(1);
		expect(unresolved[0]).toMatchObject({
			slug: "docs/untracked",
			repoPath: "docs/untracked.md",
		});
		expect(unresolved[0].reason).toContain("no commit history");
	});

	it("reports a path missing on disk as unresolved with that reason", async () => {
		const { unresolved } = await resolveArtifacts(repoRoot, [
			{ slug: "extensions/x", repoPath: "extensions/x.vsix" },
		]);

		expect(unresolved).toHaveLength(1);
		expect(unresolved[0].reason).toContain("does not exist");
	});

	it("keeps resolving the rest when one artifact is unresolved", async () => {
		const { resolved, unresolved } = await resolveArtifacts(repoRoot, [
			{ slug: "docs/untracked", repoPath: "docs/untracked.md" },
			{ slug: "docs/tracked", repoPath: "docs/tracked.md" },
		]);

		expect(Object.keys(resolved)).toEqual(["docs/tracked"]);
		expect(unresolved.map((entry) => entry.slug)).toEqual(["docs/untracked"]);
	});

	it("reports a git failure as unresolved with the git reason", async () => {
		const { unresolved } = await resolveArtifacts(join(repoRoot, "missing"), [
			{ slug: "docs/tracked", repoPath: "docs/tracked.md" },
		]);

		expect(unresolved).toHaveLength(1);
		expect(unresolved[0].reason).toContain("git log failed");
	});
});
