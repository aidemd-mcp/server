import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { existsSync } from "node:fs";
import path from "node:path";
import resolveTelemetry from "./index.js";
import resolveRoot from "../resolveRoot/index.js";

const home = path.resolve("aide-telemetry-home");

beforeEach(() => {
	vi.stubEnv("AIDEMD_HOME", home);
});

afterEach(() => {
	vi.unstubAllEnvs();
});

describe("resolveTelemetry", () => {
	it("resolves the setting file and the tally folder under the app-data root", () => {
		expect(resolveTelemetry()).toEqual({
			settingFile: path.join(home, "telemetry.json"),
			tallyFolder: path.join(home, "telemetry", "tally"),
		});
	});

	it("touches no disk", () => {
		resolveTelemetry();

		expect(existsSync(home)).toBe(false);
	});

	it("puts the setting file beside observer.json, outside any project folder", () => {
		const { root, observerFile } = resolveRoot();
		const { settingFile } = resolveTelemetry();

		expect(path.dirname(settingFile)).toBe(root);
		expect(path.dirname(settingFile)).toBe(path.dirname(observerFile));
	});

	it("answers the same for every call, with no project segment", () => {
		expect(resolveTelemetry()).toEqual(resolveTelemetry());
	});
});
