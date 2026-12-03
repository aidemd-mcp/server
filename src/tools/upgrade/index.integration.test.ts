import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { mkdtemp, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { readCanonicalDoc } from "@/service/install/initContent/index.js";
import listStaleFiles from "@/tools/info/resolveOutdated/listStaleFiles/index.js";
import type { UpgradeFileResult, UpgradeResult } from "@/types/index.js";

// ── Module mocks ─────────────────────────────────────────────────────────────
// Only what reaches outside the temp project or is not built under vitest:
// the bundled manifest (the real reader finds no built versions.json and
// returns {}, which would make the stale check pass vacuously) and the three
// checks that can probe the machine's global install.

vi.mock("./buildVersionsMeta/index.js", () => ({
	default: vi.fn(() => ({
		"aide-spec": { publishedAt: "2026-04-11T14:30:00+00:00", sourceCommit: "doc1234" },
		"bin/aide-tree": { publishedAt: "2026-04-12T10:00:00+00:00", sourceCommit: "new1234" },
	})),
}));
vi.mock("./checkMcpConfig/index.js", () => ({
	default: vi.fn(async (filePath: string) => ({
		name: "MCP config",
		filePath,
		status: "matches",
		category: "mcp",
	})),
}));
vi.mock("./checkHooksConfig/index.js", () => ({
	default: vi.fn(async () => []),
}));
vi.mock("./checkIdeConfig/index.js", () => ({
	checkZedConfig: vi.fn(async (projectRoot: string) => ({
		name: "Zed config",
		filePath: join(projectRoot, ".zed", "settings.json"),
		status: "matches",
		category: "ide",
	})),
	checkVscodeExtension: vi.fn(),
}));

import upgrade from "./index.js";
import applyFiles from "./applyFiles/index.js";

// ── Helpers ───────────────────────────────────────────────────────────────────

const LAUNCHER_NAME = ".aide/bin/aide-tree.mjs";
const LAUNCHER_KEY = "bin/aide-tree";

let tempDir: string;
let launcherPath: string;

beforeEach(async () => {
	tempDir = await mkdtemp(join(tmpdir(), "aide-upgrade-integration-"));
	launcherPath = join(tempDir, ".aide", "bin", "aide-tree.mjs");
});

afterEach(async () => {
	await rm(tempDir, { recursive: true, force: true });
});

/** The pre-0.25.0 launcher: the canonical text naming the old package. */
function makeOutdatedLauncher(): string {
	const canonical = readCanonicalDoc(LAUNCHER_KEY);
	const outdated = canonical.replaceAll("@aidemd-mcp/aidemd-mcp", "@aidemd-mcp/aidemd");
	expect(outdated).not.toBe(canonical);
	return outdated;
}

/** Writes the host's receipt: same keys as the bundled manifest, the launcher at an old commit. */
async function writeOldReceipt(): Promise<void> {
	const receipt = {
		"aide-spec": { publishedAt: "2026-04-11T14:30:00+00:00", sourceCommit: "doc1234" },
		[LAUNCHER_KEY]: { publishedAt: "2026-03-01T10:00:00+00:00", sourceCommit: "old1234" },
	};
	await writeFile(join(tempDir, ".aide", "versions.json"), JSON.stringify(receipt, null, 2) + "\n", "utf-8");
}

function findFile(result: UpgradeResult, category: string, name: string): UpgradeFileResult {
	const file = result.categories.find((c) => c.category === category)?.files.find((f) => f.name === name);
	if (!file) throw new Error(`${name} not found in ${category}`);
	return file;
}

function categoryFiles(result: UpgradeResult, category: string): UpgradeFileResult[] {
	const found = result.categories.find((c) => c.category === category);
	if (!found) throw new Error(`category ${category} not found`);
	return found.files;
}

// ── Tests ─────────────────────────────────────────────────────────────────────

describe("upgrade — aide-tree launcher end to end", () => {
	it("reports an outdated launcher, writes it on the methodology-docs apply, and clears it from the stale list on the version-metadata apply", async () => {
		await mkdir(join(tempDir, ".aide", "bin"), { recursive: true });
		await writeFile(launcherPath, makeOutdatedLauncher(), "utf-8");
		await writeOldReceipt();

		// 1. aide_info's stale list names the launcher
		expect(listStaleFiles(tempDir)).toContain(LAUNCHER_KEY);

		// 2. upgrade reports it as differs in methodology-docs
		const first = await upgrade(tempDir, "claude");
		expect(findFile(first, "methodology-docs", LAUNCHER_NAME).status).toBe("differs");

		// 3. the methodology-docs apply writes the canonical bytes
		const applied = await applyFiles(categoryFiles(first, "methodology-docs"));
		const launcher = applied.find((f) => f.name === LAUNCHER_NAME);
		expect(launcher?.status).toBe("updated");
		expect("canonicalContent" in (launcher ?? {})).toBe(false);
		expect(await readFile(launcherPath, "utf-8")).toBe(readCanonicalDoc(LAUNCHER_KEY));

		// 4. a second upgrade sees the launcher current
		const second = await upgrade(tempDir, "claude");
		expect(findFile(second, "methodology-docs", LAUNCHER_NAME).status).toBe("matches");

		// 5. applying version-metadata moves the receipt, and the launcher leaves the stale list
		expect(listStaleFiles(tempDir)).toContain(LAUNCHER_KEY);
		await applyFiles(categoryFiles(first, "version-metadata"));
		expect(listStaleFiles(tempDir)).not.toContain(LAUNCHER_KEY);
	});

	it("reports a missing launcher and creates it with canonical bytes on the methodology-docs apply", async () => {
		const result = await upgrade(tempDir, "claude");
		expect(findFile(result, "methodology-docs", LAUNCHER_NAME).status).toBe("missing");

		const applied = await applyFiles(categoryFiles(result, "methodology-docs"));
		const launcher = applied.find((f) => f.name === LAUNCHER_NAME);
		expect(launcher?.status).toBe("created");
		expect(await readFile(launcherPath, "utf-8")).toBe(readCanonicalDoc(LAUNCHER_KEY));
	});
});
