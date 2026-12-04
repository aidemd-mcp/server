import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { mkdtemp, readFile, readdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";

const now = new Date("2026-12-04T12:00:00.000Z");
const id = "8b0c5f0e-3c1e-4a57-9b1d-2f1f6e0a4c3d";
const BLOCKING = [
	["do-not-track", { DO_NOT_TRACK: "1" }, true],
	["aidemd-disabled", { AIDEMD_TELEMETRY_DISABLED: "1" }, true],
	["ci", { CI: "true" }, true],
	["non-interactive", {}, false],
] as const;

let home: string;
const settingPath = () => path.join(home, "telemetry.json");
const readFileJson = async () => JSON.parse(await readFile(settingPath(), "utf8"));
const writeSetting = (setting: object) => writeFile(settingPath(), JSON.stringify(setting), "utf8");

/** Fresh module graph per test so the process-local notice flag starts unset; decide and the module share it. */
async function load() {
	vi.resetModules();
	const { default: recordNoticeShown } = await import("./index.js");
	const { default: decide } = await import("@/service/telemetry/consent/decide/index.js");
	return { recordNoticeShown, decide };
}

beforeEach(async () => {
	home = await mkdtemp(path.join(tmpdir(), "aide-notice-"));
	vi.stubEnv("AIDEMD_HOME", home);
});

afterEach(async () => {
	vi.unstubAllEnvs();
	await rm(home, { recursive: true, force: true });
});

describe("recordNoticeShown", () => {
	it("on a fresh file draws a UUID, enables, stamps enabledSince today and makes decide answer notice-this-run", async () => {
		const { recordNoticeShown, decide } = await load();

		expect(await recordNoticeShown({ interactive: true, now, env: {} })).toEqual({ outcome: "recorded" });

		const file = await readFileJson();
		expect(file.noticeShownAt).toBe(now.toISOString());
		expect(file.installId).toMatch(/^[0-9a-f-]{36}$/);
		expect(file.enabled).toBe(true);
		expect(file.enabledSince).toBe("2026-12-04");
		expect(await decide({ interactive: true, now, env: {} })).toEqual({ allowed: false, decidedBy: "notice-this-run" });
	});

	it("keeps a persisted off: enabled stays false and disabledBy stays", async () => {
		await writeSetting({ version: 1, noticeShownAt: null, enabled: false, enabledSince: null, disabledBy: "do-not-track", installId: null, lastHandledDay: null });
		const { recordNoticeShown } = await load();

		expect(await recordNoticeShown({ interactive: true, now, env: {} })).toEqual({ outcome: "recorded" });

		const file = await readFileJson();
		expect(file.enabled).toBe(false);
		expect(file.disabledBy).toBe("do-not-track");
		expect(file.enabledSince).toBeNull();
		expect(file.noticeShownAt).toBe(now.toISOString());
	});

	it("a second notice is already-shown, leaves the file untouched and keeps the id", async () => {
		const { recordNoticeShown } = await load();
		await recordNoticeShown({ interactive: true, now, env: {} });
		const before = await readFile(settingPath(), "utf8");

		expect(await recordNoticeShown({ interactive: true, now: new Date("2026-12-05T08:00:00.000Z"), env: {} })).toEqual({ outcome: "already-shown" });

		expect(await readFile(settingPath(), "utf8")).toBe(before);
	});

	it("an existing install id survives the first notice", async () => {
		await writeSetting({ version: 1, noticeShownAt: null, enabled: false, enabledSince: null, disabledBy: null, installId: id, lastHandledDay: null });
		const { recordNoticeShown } = await load();

		await recordNoticeShown({ interactive: true, now, env: {} });

		expect((await readFileJson()).installId).toBe(id);
	});

	it.each(BLOCKING)("is refused under %s with no file written", async (decidedBy, env, interactive) => {
		const { recordNoticeShown } = await load();

		expect(await recordNoticeShown({ interactive, now, env })).toEqual({ outcome: "refused", decidedBy });

		expect(await readdir(home)).toEqual([]);
	});
});
