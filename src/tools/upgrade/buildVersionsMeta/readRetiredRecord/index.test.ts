import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("node:fs");

import { readFileSync } from "node:fs";
import type { RetiredRecord } from "@/types/index.js";
import readRetiredRecord from "./index.js";

const mockReadFileSync = readFileSync as ReturnType<typeof vi.fn>;

const sampleRecord: RetiredRecord = {
	".claude/commands/aide/spec.md": ["a".repeat(64), "b".repeat(64)],
	".claude/commands/aide/plan.md": ["c".repeat(64)],
};

beforeEach(() => {
	vi.resetAllMocks();
});

describe("readRetiredRecord", () => {
	it("returns the parsed record when retired.json exists", () => {
		mockReadFileSync.mockReturnValue(JSON.stringify(sampleRecord));

		expect(readRetiredRecord()).toEqual(sampleRecord);
	});

	it("returns an empty record and warns when retired.json is missing", () => {
		mockReadFileSync.mockImplementation(() => {
			throw new Error("ENOENT: no such file or directory");
		});
		const warn = vi.spyOn(console, "warn").mockImplementation(() => {});

		expect(readRetiredRecord()).toEqual({});
		expect(warn).toHaveBeenCalledWith(
			"[aide] retired.json not found — run `npm run build` to generate it.",
		);
	});
});
