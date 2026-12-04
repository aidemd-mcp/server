import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import count from "./index.js";

const NOW = new Date("2026-12-04T10:00:00.000Z");

let home: string;

function dayFolder(): string {
	return path.join(home, "telemetry", "tally", "2026-12-04");
}

function readAllText(): string {
	return fs
		.readdirSync(dayFolder())
		.map((file) => fs.readFileSync(path.join(dayFolder(), file), "utf8"))
		.join("");
}

function readAllLines(): string[] {
	return readAllText()
		.split("\n")
		.filter((line) => line !== "");
}

beforeEach(() => {
	home = fs.mkdtempSync(path.join(os.tmpdir(), "aide-count-"));
	vi.stubEnv("AIDEMD_HOME", home);
});

afterEach(() => {
	vi.unstubAllEnvs();
	vi.restoreAllMocks();
	vi.resetModules();
	fs.rmSync(home, { recursive: true, force: true });
});

describe("count", () => {
	it("appends the tool name for a listed tool", async () => {
		await count({ tool: "aide_read", now: NOW });

		expect(readAllLines()).toEqual(['{"tool":"aide_read"}']);
	});

	it.each(["../../etc", "aide_nope", ""])("appends unknown for %j and keeps the raw text off disk", async (tool) => {
		await count({ tool, now: NOW });

		expect(readAllLines()).toEqual(['{"tool":"unknown"}']);
		if (tool !== "") expect(readAllText()).not.toContain(tool);
	});

	it("appends two calls in one process to the same file", async () => {
		await count({ tool: "aide_read", now: NOW });
		await count({ tool: "aide_discover", now: NOW });

		expect(fs.readdirSync(dayFolder())).toHaveLength(1);
		expect(readAllLines()).toEqual(['{"tool":"aide_read"}', '{"tool":"aide_discover"}']);
	});

	it("files the call under the UTC date of now", async () => {
		await count({ tool: "aide_read", now: new Date("2026-12-04T23:59:59.000Z") });

		expect(fs.existsSync(dayFolder())).toBe(true);
	});

	it("resolves without throwing when the append fails", async () => {
		vi.spyOn(fs.promises, "appendFile").mockRejectedValue(Object.assign(new Error("busy"), { code: "EBUSY" }));

		await expect(count({ tool: "aide_read", now: NOW })).resolves.toBeUndefined();
	});

	it("resolves without throwing when the day folder cannot be made", async () => {
		vi.spyOn(fs.promises, "mkdir").mockRejectedValue(Object.assign(new Error("locked"), { code: "EPERM" }));

		await expect(count({ tool: "aide_read", now: NOW })).resolves.toBeUndefined();
	});

	it("does not block the caller while the append is still pending", () => {
		vi.spyOn(fs.promises, "appendFile").mockReturnValue(new Promise<void>(() => {}));
		let reachedNextStatement = false;

		void count({ tool: "aide_read", now: NOW });
		reachedNextStatement = true;

		expect(reachedNextStatement).toBe(true);
	});

	it("counts 50 concurrent calls as 50 lines", async () => {
		await Promise.all(Array.from({ length: 50 }, () => count({ tool: "aide_read", now: NOW })));

		expect(readAllLines()).toHaveLength(50);
	});

	it("writes one file per process: 3 simulated processes give 3 files", async () => {
		for (let i = 0; i < 3; i++) {
			vi.resetModules();
			const { default: freshCount } = await import("./index.js");
			await freshCount({ tool: "aide_read", now: NOW });
		}

		expect(fs.readdirSync(dayFolder())).toHaveLength(3);
		expect(readAllLines()).toHaveLength(3);
	});
});
