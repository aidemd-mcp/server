import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import appendLine from "./index.js";
import processToken from "../processToken/index.js";

let home: string;

beforeEach(() => {
	home = fs.mkdtempSync(path.join(os.tmpdir(), "aide-append-line-"));
	vi.stubEnv("AIDEMD_HOME", home);
});

afterEach(() => {
	vi.unstubAllEnvs();
	vi.restoreAllMocks();
	fs.rmSync(home, { recursive: true, force: true });
});

describe("appendLine", () => {
	it("makes the day folder and appends one JSON line to this process's file", async () => {
		await appendLine({ day: "2026-12-04", line: { tool: "aide_read" } });

		const file = path.join(home, "telemetry", "tally", "2026-12-04", `${processToken()}.jsonl`);
		expect(fs.readFileSync(file, "utf8")).toBe('{"tool":"aide_read"}\n');
	});

	it("appends a second line after the first without rewriting it", async () => {
		await appendLine({ day: "2026-12-04", line: { tool: "aide_read" } });
		await appendLine({ day: "2026-12-04", line: { agent: "cursor" } });

		const file = path.join(home, "telemetry", "tally", "2026-12-04", `${processToken()}.jsonl`);
		expect(fs.readFileSync(file, "utf8")).toBe('{"tool":"aide_read"}\n{"agent":"cursor"}\n');
	});

	it("never reads the file it appends to", async () => {
		const readFile = vi.spyOn(fs.promises, "readFile");

		await appendLine({ day: "2026-12-04", line: { tool: "aide_read" } });

		expect(readFile).not.toHaveBeenCalled();
	});

	it("rejects when the file cannot be written", async () => {
		vi.spyOn(fs.promises, "appendFile").mockRejectedValue(Object.assign(new Error("busy"), { code: "EBUSY" }));

		await expect(appendLine({ day: "2026-12-04", line: { tool: "aide_read" } })).rejects.toThrow("busy");
	});
});
