import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { mkdtemp, readFile, readdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";

const now = new Date("2026-12-04T12:00:00.000Z");
const later = new Date("2026-12-10T09:00:00.000Z");
const id = "8b0c5f0e-3c1e-4a57-9b1d-2f1f6e0a4c3d";
const BLOCKING = [
	["do-not-track", { DO_NOT_TRACK: "1" }, true],
	["aidemd-disabled", { AIDEMD_TELEMETRY_DISABLED: "1" }, true],
	["ci", { CI: "true" }, true],
	["non-interactive", {}, false],
] as const;

const shownOn = {
	version: 1,
	noticeShownAt: "2026-12-01T10:02:11.000Z",
	enabled: true,
	enabledSince: "2026-12-01",
	disabledBy: null,
	installId: id,
	lastHandledDay: null,
};

let home: string;
const settingPath = () => path.join(home, "telemetry.json");
const readFileJson = async () => JSON.parse(await readFile(settingPath(), "utf8"));
const writeSetting = (setting: object) => writeFile(settingPath(), JSON.stringify(setting), "utf8");

/** Fresh module graph per test so the process-local notice flag starts unset; the modules under test share it. */
async function load() {
	vi.resetModules();
	const { default: turnOn } = await import("./index.js");
	const { default: turnOff } = await import("@/service/telemetry/consent/turnOff/index.js");
	const { default: decide } = await import("@/service/telemetry/consent/decide/index.js");
	return { turnOn, turnOff, decide };
}

beforeEach(async () => {
	home = await mkdtemp(path.join(tmpdir(), "aide-turnon-"));
	vi.stubEnv("AIDEMD_HOME", home);
});

afterEach(async () => {
	vi.unstubAllEnvs();
	await rm(home, { recursive: true, force: true });
});

describe("turnOn", () => {
	it("on a fresh file records the notice and enables", async () => {
		const { turnOn, decide } = await load();

		expect(await turnOn({ interactive: true, now, env: {} })).toEqual({ outcome: "turned-on" });

		const file = await readFileJson();
		expect(file.noticeShownAt).toBe(now.toISOString());
		expect(file.enabled).toBe(true);
		expect(file.enabledSince).toBe("2026-12-04");
		expect(file.installId).toMatch(/^[0-9a-f-]{36}$/);
		expect(await decide({ interactive: true, now, env: {} })).toEqual({ allowed: false, decidedBy: "notice-this-run" });
	});

	it("after a persisted do-not-track off (switch now unset) clears disabledBy, re-stamps enabledSince and keeps the id", async () => {
		await writeSetting({ ...shownOn, enabled: false, disabledBy: "do-not-track" });
		const { turnOn } = await load();

		expect(await turnOn({ interactive: true, now: later, env: {} })).toEqual({ outcome: "turned-on" });

		const file = await readFileJson();
		expect(file.enabled).toBe(true);
		expect(file.disabledBy).toBeNull();
		expect(file.enabledSince).toBe("2026-12-10");
		expect(file.installId).toBe(id);
	});

	it("when already on returns already-on and leaves the file untouched", async () => {
		await writeSetting(shownOn);
		const before = await readFile(settingPath(), "utf8");
		const { turnOn } = await load();

		expect(await turnOn({ interactive: true, now, env: {} })).toEqual({ outcome: "already-on" });

		expect(await readFile(settingPath(), "utf8")).toBe(before);
	});

	it("off then on re-stamps enabledSince to today", async () => {
		await writeSetting(shownOn);
		const { turnOn, turnOff } = await load();
		await turnOff();

		expect(await turnOn({ interactive: true, now: later, env: {} })).toEqual({ outcome: "turned-on" });

		const file = await readFileJson();
		expect(file.enabled).toBe(true);
		expect(file.disabledBy).toBeNull();
		expect(file.enabledSince).toBe("2026-12-10");
	});

	it.each(BLOCKING)("is refused under %s with no file written", async (decidedBy, env, interactive) => {
		const { turnOn } = await load();

		expect(await turnOn({ interactive, now, env })).toEqual({ outcome: "refused", decidedBy });

		expect(await readdir(home)).toEqual([]);
	});
});
