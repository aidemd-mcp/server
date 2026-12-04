import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import prune from "./index.js";

let home: string;
let tally: string;

function makeDay(name: string): void {
	const folder = path.join(tally, name);
	fs.mkdirSync(folder, { recursive: true });
	fs.writeFileSync(path.join(folder, "a.jsonl"), '{"tool":"aide_read"}\n');
}

function remaining(): string[] {
	return fs.readdirSync(tally).sort();
}

beforeEach(() => {
	home = fs.mkdtempSync(path.join(os.tmpdir(), "aide-prune-"));
	tally = path.join(home, "telemetry", "tally");
	fs.mkdirSync(tally, { recursive: true });
	vi.stubEnv("AIDEMD_HOME", home);
});

afterEach(() => {
	vi.restoreAllMocks();
	vi.unstubAllEnvs();
	fs.rmSync(home, { recursive: true, force: true });
});

describe("prune", () => {
	it("removes handled and expired days and leaves the rest", async () => {
		for (const name of ["2026-12-02", "2026-12-05", "2026-12-06", "2026-12-09", "notes", "2026-13-01"]) makeDay(name);

		await prune({ today: "2026-12-10", lastHandledDay: "2026-12-05" });

		expect(remaining()).toEqual(["2026-12-06", "2026-12-09", "2026-13-01", "notes"]);
	});

	it("removes only expired days when nothing has been handled", async () => {
		for (const name of ["2026-12-02", "2026-12-03", "2026-12-04", "2026-12-09"]) makeDay(name);

		await prune({ today: "2026-12-10", lastHandledDay: null });

		expect(remaining()).toEqual(["2026-12-03", "2026-12-04", "2026-12-09"]);
	});

	it("never removes today's folder, even when it reads as handled", async () => {
		makeDay("2026-12-10");

		await prune({ today: "2026-12-10", lastHandledDay: "2026-12-10" });

		expect(remaining()).toEqual(["2026-12-10"]);
	});

	it("leaves a plain file whose name is a date alone", async () => {
		fs.writeFileSync(path.join(tally, "2026-12-01"), "x");

		await prune({ today: "2026-12-10", lastHandledDay: "2026-12-09" });

		expect(remaining()).toEqual(["2026-12-01"]);
	});

	it("resolves when the tally folder does not exist", async () => {
		fs.rmSync(path.join(home, "telemetry"), { recursive: true, force: true });

		await expect(prune({ today: "2026-12-10", lastHandledDay: null })).resolves.toBeUndefined();
	});

	it("still removes the other folders when one removal fails", async () => {
		for (const name of ["2026-12-01", "2026-12-02", "2026-12-03"]) makeDay(name);
		const realRm = fs.promises.rm.bind(fs.promises);
		vi.spyOn(fs.promises, "rm").mockImplementation(async (target, options) => {
			if (String(target).endsWith("2026-12-02")) throw Object.assign(new Error("busy"), { code: "EBUSY" });
			return realRm(target, options);
		});

		await expect(prune({ today: "2026-12-10", lastHandledDay: "2026-12-03" })).resolves.toBeUndefined();

		expect(remaining()).toEqual(["2026-12-02"]);
	});
});
