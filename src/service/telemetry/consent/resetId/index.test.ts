import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { mkdtemp, readFile, rm, stat, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";

const OLD_ID = "8b0c5f0e-3c1e-4a57-9b1d-2f1f6e0a4c3d";
const NEW_ID = "11111111-2222-4333-8444-555555555555";

const shownOn = {
	version: 1,
	noticeShownAt: "2026-12-01T10:02:11.000Z",
	enabled: true,
	enabledSince: "2026-12-01",
	disabledBy: null,
	installId: OLD_ID,
	lastHandledDay: "2026-12-02",
};

let home: string;
const settingPath = () => path.join(home, "telemetry.json");
const readSaved = async () => JSON.parse(await readFile(settingPath(), "utf8"));

beforeEach(async () => {
	home = await mkdtemp(path.join(tmpdir(), "aide-reset-"));
	vi.stubEnv("AIDEMD_HOME", home);
	vi.resetModules();
});

afterEach(async () => {
	vi.doUnmock("node:crypto");
	vi.unstubAllEnvs();
	await rm(home, { recursive: true, force: true });
});

describe("resetId", () => {
	it("changes only installId and resolves the new one", async () => {
		await writeFile(settingPath(), JSON.stringify(shownOn), "utf8");
		const { default: resetId } = await import("./index.js");

		const { installId } = await resetId();

		expect(installId).not.toBe(OLD_ID);
		expect(await readSaved()).toEqual({ ...shownOn, installId });
	});

	it("draws an id when none exists, leaving the notice untouched", async () => {
		const { default: resetId } = await import("./index.js");

		const { installId } = await resetId();

		expect(installId).toMatch(/^[0-9a-f-]{36}$/);
		expect(await readSaved()).toMatchObject({ noticeShownAt: null, enabled: false, installId });
	});

	it("never returns the old value, drawing again when the generator repeats it", async () => {
		await writeFile(settingPath(), JSON.stringify(shownOn), "utf8");
		const randomUUID = vi.fn().mockReturnValueOnce(OLD_ID).mockReturnValueOnce(NEW_ID);
		vi.doMock("node:crypto", async (importOriginal) => ({
			...(await importOriginal<typeof import("node:crypto")>()),
			randomUUID,
		}));
		const { default: resetId } = await import("./index.js");

		const { installId } = await resetId();

		expect(installId).toBe(NEW_ID);
		expect(randomUUID).toHaveBeenCalledTimes(2);
		expect((await readSaved()).installId).toBe(NEW_ID);
	});

	it("does not touch the setting file until it is called", async () => {
		await import("./index.js");

		await expect(stat(settingPath())).rejects.toMatchObject({ code: "ENOENT" });
	});
});
