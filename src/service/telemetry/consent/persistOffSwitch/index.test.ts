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
const readSaved = async () => JSON.parse(await readFile(settingPath(), "utf8"));

beforeEach(async () => {
	home = await mkdtemp(path.join(tmpdir(), "aide-persist-"));
	vi.stubEnv("AIDEMD_HOME", home);
	vi.resetModules();
});

afterEach(async () => {
	vi.doUnmock("@/service/telemetry/consent/shared/updateSetting/index.js");
	vi.unstubAllEnvs();
	await rm(home, { recursive: true, force: true });
});

describe("persistOffSwitch", () => {
	it.each([
		[{ DO_NOT_TRACK: "1" }, "do-not-track"],
		[{ AIDEMD_TELEMETRY_DISABLED: "1" }, "aidemd-disabled"],
		[{ DO_NOT_TRACK: "1", AIDEMD_TELEMETRY_DISABLED: "1" }, "do-not-track"],
	])("with %j writes disabledBy %s", async (env, expected) => {
		await writeFile(settingPath(), JSON.stringify(shownOn), "utf8");
		const { default: persistOffSwitch } = await import("./index.js");

		await persistOffSwitch({ env });

		expect(await readSaved()).toEqual({ ...shownOn, enabled: false, disabledBy: expected });
	});

	it("writes even when the notice was never shown", async () => {
		const { default: persistOffSwitch } = await import("./index.js");

		await persistOffSwitch({ env: { DO_NOT_TRACK: "1" } });

		expect(await readSaved()).toMatchObject({ noticeShownAt: null, enabled: false, disabledBy: "do-not-track" });
	});

	it("writes nothing the second time with the same switch", async () => {
		const { default: persistOffSwitch } = await import("./index.js");
		await persistOffSwitch({ env: { DO_NOT_TRACK: "1" } });
		const before = await stat(settingPath());

		await persistOffSwitch({ env: { DO_NOT_TRACK: "1" } });

		expect((await stat(settingPath())).mtimeMs).toBe(before.mtimeMs);
	});

	it("rewrites when the switch changes from aidemd-disabled to do-not-track", async () => {
		await writeFile(settingPath(), JSON.stringify({ ...shownOn, enabled: false, disabledBy: "aidemd-disabled" }), "utf8");
		const { default: persistOffSwitch } = await import("./index.js");

		await persistOffSwitch({ env: { DO_NOT_TRACK: "1" } });

		expect((await readSaved()).disabledBy).toBe("do-not-track");
	});

	it("takes over a user off, recording the seen switch", async () => {
		await writeFile(settingPath(), JSON.stringify({ ...shownOn, enabled: false, disabledBy: "user" }), "utf8");
		const { default: persistOffSwitch } = await import("./index.js");

		await persistOffSwitch({ env: { AIDEMD_TELEMETRY_DISABLED: "1" } });

		expect((await readSaved()).disabledBy).toBe("aidemd-disabled");
	});

	it("with no switch never creates the file", async () => {
		const { default: persistOffSwitch } = await import("./index.js");

		await persistOffSwitch({ env: { DO_NOT_TRACK: "0", AIDEMD_TELEMETRY_DISABLED: "" } });

		await expect(stat(settingPath())).rejects.toMatchObject({ code: "ENOENT" });
	});

	it("resolves when the write fails", async () => {
		const updateSetting = vi.fn().mockRejectedValue(new Error("EACCES"));
		vi.doMock("@/service/telemetry/consent/shared/updateSetting/index.js", () => ({ default: updateSetting }));
		const { default: persistOffSwitch } = await import("./index.js");

		await expect(persistOffSwitch({ env: { DO_NOT_TRACK: "1" } })).resolves.toBeUndefined();
		expect(updateSetting).toHaveBeenCalledTimes(1);
	});
});
