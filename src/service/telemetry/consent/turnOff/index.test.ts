import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { mkdtemp, readFile, rm, stat, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";

const shownOn = {
	version: 1,
	noticeShownAt: "2026-12-01T10:02:11.000Z",
	enabled: true,
	enabledSince: "2026-12-01",
	disabledBy: null,
	installId: "8b0c5f0e-3c1e-4a57-9b1d-2f1f6e0a4c3d",
	lastHandledDay: null,
};

let home: string;
const settingPath = () => path.join(home, "telemetry.json");

beforeEach(async () => {
	home = await mkdtemp(path.join(tmpdir(), "aide-turnoff-"));
	vi.stubEnv("AIDEMD_HOME", home);
});

afterEach(async () => {
	vi.unstubAllEnvs();
	await rm(home, { recursive: true, force: true });
});

describe("turnOff", () => {
	it("sets enabled false and disabledBy user, changing nothing else", async () => {
		await writeFile(settingPath(), JSON.stringify(shownOn), "utf8");
		const { default: turnOff } = await import("./index.js");

		await turnOff();

		expect(JSON.parse(await readFile(settingPath(), "utf8"))).toEqual({ ...shownOn, enabled: false, disabledBy: "user" });
	});

	it("still writes under CI", async () => {
		vi.stubEnv("CI", "true");
		await writeFile(settingPath(), JSON.stringify(shownOn), "utf8");
		const { default: turnOff } = await import("./index.js");

		await turnOff();

		expect(JSON.parse(await readFile(settingPath(), "utf8")).disabledBy).toBe("user");
	});

	it("takes a forced off over to user", async () => {
		await writeFile(settingPath(), JSON.stringify({ ...shownOn, enabled: false, disabledBy: "do-not-track" }), "utf8");
		const { default: turnOff } = await import("./index.js");

		await turnOff();

		expect(JSON.parse(await readFile(settingPath(), "utf8")).disabledBy).toBe("user");
	});

	it("writes nothing when already off by the user", async () => {
		await writeFile(settingPath(), JSON.stringify({ ...shownOn, enabled: false, disabledBy: "user" }), "utf8");
		const before = await stat(settingPath());
		const { default: turnOff } = await import("./index.js");

		await turnOff();

		expect((await stat(settingPath())).mtimeMs).toBe(before.mtimeMs);
	});
});
