import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";

const shown = {
	version: 1,
	noticeShownAt: "2026-12-01T10:02:11.000Z",
	enabled: true,
	enabledSince: "2026-12-01",
	disabledBy: null,
	installId: "8b0c5f0e-3c1e-4a57-9b1d-2f1f6e0a4c3d",
	lastHandledDay: null,
};

const now = new Date("2026-12-04T12:00:00.000Z");

let home: string;

/** Fresh module graph per test so the process-local notice flag starts unset. */
async function load() {
	vi.resetModules();
	const { default: decide } = await import("./index.js");
	const { default: noticeFlag } = await import("@/service/telemetry/consent/shared/noticeFlag/index.js");
	return { decide, noticeFlag };
}

async function writeSetting(setting: object): Promise<void> {
	await writeFile(path.join(home, "telemetry.json"), JSON.stringify(setting), "utf8");
}

beforeEach(async () => {
	home = await mkdtemp(path.join(tmpdir(), "aide-decide-"));
	vi.stubEnv("AIDEMD_HOME", home);
});

afterEach(async () => {
	vi.unstubAllEnvs();
	await rm(home, { recursive: true, force: true });
});

describe("decide", () => {
	it("row 1: DO_NOT_TRACK decides do-not-track", async () => {
		const { decide } = await load();

		expect(await decide({ interactive: true, now, env: { DO_NOT_TRACK: "1" } })).toEqual({
			allowed: false,
			decidedBy: "do-not-track",
		});
	});

	it("row 2: AIDEMD_TELEMETRY_DISABLED decides aidemd-disabled", async () => {
		const { decide } = await load();

		expect(await decide({ interactive: true, now, env: { AIDEMD_TELEMETRY_DISABLED: "1" } })).toEqual({
			allowed: false,
			decidedBy: "aidemd-disabled",
		});
	});

	it("row 3: CI decides ci", async () => {
		const { decide } = await load();

		expect(await decide({ interactive: true, now, env: { CI: "true" } })).toEqual({ allowed: false, decidedBy: "ci" });
	});

	it("row 4: a non-interactive caller decides non-interactive", async () => {
		const { decide } = await load();

		expect(await decide({ interactive: false, now, env: {} })).toEqual({ allowed: false, decidedBy: "non-interactive" });
	});

	it("row 5: no file reads as notice-not-shown", async () => {
		const { decide } = await load();

		expect(await decide({ interactive: true, now, env: {} })).toEqual({ allowed: false, decidedBy: "notice-not-shown" });
	});

	it("row 5: a deleted file reads as notice-not-shown even after a file said on", async () => {
		const { decide } = await load();
		await writeSetting(shown);
		expect((await decide({ interactive: true, now, env: {} })).allowed).toBe(true);

		await rm(path.join(home, "telemetry.json"));

		expect(await decide({ interactive: true, now, env: {} })).toEqual({ allowed: false, decidedBy: "notice-not-shown" });
	});

	it("row 6: a notice recorded by this process today decides notice-this-run", async () => {
		const { decide, noticeFlag } = await load();
		await writeSetting(shown);
		noticeFlag.mark("2026-12-04");

		expect(await decide({ interactive: true, now, env: {} })).toEqual({ allowed: false, decidedBy: "notice-this-run" });
	});

	it("row 6 ends with the UTC day it was recorded on (observer case)", async () => {
		const { decide, noticeFlag } = await load();
		await writeSetting(shown);
		noticeFlag.mark("2026-12-04");

		const nextDay = new Date("2026-12-05T00:00:00.000Z");

		expect(await decide({ interactive: true, now: nextDay, env: {} })).toEqual({ allowed: true, decidedBy: "setting-on" });
	});

	it("row 7: an off setting decides setting-off", async () => {
		const { decide } = await load();
		await writeSetting({ ...shown, enabled: false, disabledBy: "user" });

		expect(await decide({ interactive: true, now, env: {} })).toEqual({ allowed: false, decidedBy: "setting-off" });
	});

	it("row 8: shown, on and unblocked decides setting-on", async () => {
		const { decide } = await load();
		await writeSetting(shown);

		expect(await decide({ interactive: true, now, env: {} })).toEqual({ allowed: true, decidedBy: "setting-on" });
	});

	it("DO_NOT_TRACK beats a file that says on", async () => {
		const { decide } = await load();
		await writeSetting(shown);

		expect(await decide({ interactive: true, now, env: { DO_NOT_TRACK: "1" } })).toEqual({
			allowed: false,
			decidedBy: "do-not-track",
		});
	});

	it("non-interactive beats a shown, on setting", async () => {
		const { decide } = await load();
		await writeSetting(shown);

		expect(await decide({ interactive: false, now, env: {} })).toEqual({ allowed: false, decidedBy: "non-interactive" });
	});

	it("a blocking switch beats the notice-not-shown row", async () => {
		const { decide } = await load();

		expect(await decide({ interactive: true, now, env: { CI: "1", DO_NOT_TRACK: "1" } })).toEqual({
			allowed: false,
			decidedBy: "do-not-track",
		});
	});

	it("never reads process.env when env is passed", async () => {
		vi.stubEnv("DO_NOT_TRACK", "1");
		const { decide } = await load();
		await writeSetting(shown);

		expect(await decide({ interactive: true, now, env: {} })).toEqual({ allowed: true, decidedBy: "setting-on" });
	});
});
