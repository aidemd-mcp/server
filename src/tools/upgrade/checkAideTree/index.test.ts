import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { mkdtemp, mkdir, readFile, rm, writeFile, access } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { readCanonicalDoc } from "@/service/install/initContent/index.js";
import checkAideTree from "./index.js";

let tempDir: string;
let launcherPath: string;

beforeEach(async () => {
	tempDir = await mkdtemp(join(tmpdir(), "check-aide-tree-"));
	await mkdir(join(tempDir, ".aide", "bin"), { recursive: true });
	launcherPath = join(tempDir, ".aide", "bin", "aide-tree.mjs");
});

afterEach(async () => {
	await rm(tempDir, { recursive: true, force: true });
});

describe("checkAideTree", () => {
	it("reports matches for a byte-identical launcher, without canonicalContent", async () => {
		await writeFile(launcherPath, readCanonicalDoc("bin/aide-tree"), "utf-8");

		const result = await checkAideTree({ projectRoot: tempDir, docHubDir: ".aide/docs" });

		expect(result.status).toBe("matches");
		expect(result.category).toBe("methodology-docs");
		expect(result.name).toBe(".aide/bin/aide-tree.mjs");
		expect(result.filePath).toBe(launcherPath);
		expect("canonicalContent" in result).toBe(false);
	});

	it("reports differs with the canonical bytes for an outdated launcher", async () => {
		const canonical = readCanonicalDoc("bin/aide-tree");
		const outdated = canonical.replaceAll("@aidemd-mcp/aidemd-mcp", "@aidemd-mcp/aidemd");
		expect(outdated).not.toBe(canonical);
		await writeFile(launcherPath, outdated, "utf-8");

		const result = await checkAideTree({ projectRoot: tempDir, docHubDir: ".aide/docs" });

		expect(result.status).toBe("differs");
		expect(result.canonicalContent).toBe(canonical);
	});

	it("reports missing with the canonical bytes when no launcher exists", async () => {
		const result = await checkAideTree({ projectRoot: tempDir, docHubDir: ".aide/docs" });

		expect(result.status).toBe("missing");
		expect(result.canonicalContent).toBe(readCanonicalDoc("bin/aide-tree"));
	});

	it("never writes the host file", async () => {
		const outdated = "outdated launcher bytes\n";
		await writeFile(launcherPath, outdated, "utf-8");
		await checkAideTree({ projectRoot: tempDir, docHubDir: ".aide/docs" });
		expect(await readFile(launcherPath, "utf-8")).toBe(outdated);

		await rm(launcherPath);
		await checkAideTree({ projectRoot: tempDir, docHubDir: ".aide/docs" });
		await expect(access(launcherPath)).rejects.toThrow();
	});
});
