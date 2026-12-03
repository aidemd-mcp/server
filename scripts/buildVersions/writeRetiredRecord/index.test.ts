import { existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/tools/upgrade/buildVersionsMeta/collectRetiredRecord/index.js", () => ({
	default: vi.fn(),
}));

import collectRetiredRecord from "@/tools/upgrade/buildVersionsMeta/collectRetiredRecord/index.js";
import writeRetiredRecord from "./index.js";

const mockCollect = collectRetiredRecord as ReturnType<typeof vi.fn>;

const RECORD = {
	".claude/commands/aide/spec.md": ["a".repeat(64)],
	".claude/commands/aide/plan.md": ["b".repeat(64), "c".repeat(64)],
};

let repoRoot: string;

beforeEach(() => {
	vi.clearAllMocks();
	repoRoot = mkdtempSync(join(tmpdir(), "write-retired-record-"));
});

afterEach(() => {
	rmSync(repoRoot, { recursive: true, force: true });
});

describe("writeRetiredRecord", () => {
	it("writes the record to dist/retired.json and returns its key count", async () => {
		mockCollect.mockResolvedValue(RECORD);

		const count = await writeRetiredRecord(repoRoot);

		const raw = readFileSync(join(repoRoot, "dist", "retired.json"), "utf-8");
		expect(JSON.parse(raw)).toEqual(RECORD);
		expect(raw.endsWith("\n")).toBe(true);
		expect(count).toBe(2);
		expect(mockCollect).toHaveBeenCalledWith(repoRoot);
	});

	it("creates the dist folder when it does not exist yet", async () => {
		mockCollect.mockResolvedValue(RECORD);
		expect(existsSync(join(repoRoot, "dist"))).toBe(false);

		await writeRetiredRecord(repoRoot);

		expect(existsSync(join(repoRoot, "dist", "retired.json"))).toBe(true);
	});

	it("rejects with the collector's message and writes nothing", async () => {
		const message = "build-versions: no release tags found in this clone";
		mockCollect.mockRejectedValue(new Error(message));

		await expect(writeRetiredRecord(repoRoot)).rejects.toThrow(message);

		expect(existsSync(join(repoRoot, "dist", "retired.json"))).toBe(false);
	});
});
