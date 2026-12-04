import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { existsSync } from "node:fs";
import { mkdtemp, readdir, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import createTelemetry from "./index.js";
import resolveTelemetry from "../resolveTelemetry/index.js";

let appData: string;

beforeEach(async () => {
	appData = await mkdtemp(path.join(tmpdir(), "aide-createtelemetry-"));
	vi.stubEnv("AIDEMD_HOME", path.join(appData, "aidemd"));
});

afterEach(async () => {
	vi.unstubAllEnvs();
	await rm(appData, { recursive: true, force: true });
});

describe("createTelemetry", () => {
	it("creates the tally folder and returns the resolved paths", async () => {
		const paths = await createTelemetry();

		expect(paths).toEqual(resolveTelemetry());
		expect(existsSync(paths.tallyFolder)).toBe(true);
	});

	it("is a no-op the second time", async () => {
		const first = await createTelemetry();
		const second = await createTelemetry();

		expect(second).toEqual(first);
		expect(existsSync(first.tallyFolder)).toBe(true);
	});

	it("writes no telemetry.json and nothing else beside the telemetry folder", async () => {
		const paths = await createTelemetry();

		expect(existsSync(paths.settingFile)).toBe(false);
		expect(await readdir(path.dirname(paths.settingFile))).toEqual(["telemetry"]);
		expect(await readdir(path.dirname(paths.tallyFolder))).toEqual(["tally"]);
	});
});
