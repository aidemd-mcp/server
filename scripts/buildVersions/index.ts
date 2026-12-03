import { execFile } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { promisify } from "node:util";
import assertFullClone from "@/tools/upgrade/buildVersionsMeta/assertFullClone/index.js";
import enumerateArtifacts from "@/tools/upgrade/buildVersionsMeta/enumerateArtifacts/index.js";
import formatUnresolved from "./formatUnresolved/index.js";
import resolveArtifacts from "./resolveArtifacts/index.js";
import writeRetiredRecord from "./writeRetiredRecord/index.js";

const execFileAsync = promisify(execFile);

/**
 * Repo root is process.cwd() — this script is always invoked from the repo
 * root via a package.json script, so cwd is stable and correct. Unlike the
 * runtime reader (which must use import.meta.url because it runs inside the
 * host's cwd), the build script controls its own launch context.
 */
const REPO_ROOT = process.cwd();

async function main(): Promise<void> {
	const artifacts = enumerateArtifacts();

	// Verify git is reachable before iterating — a single failure here means
	// the git binary is absent and the entire manifest would be empty.
	try {
		await execFileAsync("git", ["--version"], { cwd: REPO_ROOT });
	} catch (cause) {
		process.stderr.write("build-versions: git is not available\n");
		process.exit(1);
	}

	// A shallow clone collapses every artifact to HEAD, so the build aborts rather than ship that manifest.
	try {
		await assertFullClone(REPO_ROOT);
	} catch (error) {
		process.stderr.write(
			`${error instanceof Error ? error.message : "build-versions: shallow-clone check failed"}\n`,
		);
		process.exit(1);
	}

	try {
		const retiredCount = await writeRetiredRecord(REPO_ROOT);
		process.stderr.write(`retired.json: ${retiredCount} retired files\n`);
	} catch (error) {
		process.stderr.write(
			`${error instanceof Error ? error.message : "build-versions: retired-file record failed"}\n`,
		);
		process.exit(1);
	}

	const { resolved: result, unresolved } = await resolveArtifacts(
		REPO_ROOT,
		artifacts,
	);

	// Published builds (CI) must carry a commit for every artifact shipped; a
	// local build with new, uncommitted files warns and continues.
	if (unresolved.length > 0) {
		process.stderr.write(`${formatUnresolved(unresolved)}\n`);
		if (process.env.CI) process.exit(1);
		process.stderr.write(
			"build-versions: warning — continuing locally (CI unset); versions.json is partial\n",
		);
	}

	if (Object.keys(result).length === 0) {
		process.stderr.write(
			"build-versions: zero artifacts resolved — aborting to prevent empty manifest\n",
		);
		process.exit(1);
	}

	const outDir = join(REPO_ROOT, "dist");
	mkdirSync(outDir, { recursive: true });
	const outPath = join(outDir, "versions.json");
	writeFileSync(outPath, JSON.stringify(result, null, 2) + "\n", "utf-8");

	const count = Object.keys(result).length;
	process.stderr.write(`versions.json: ${count} artifacts\n`);
}

main();
