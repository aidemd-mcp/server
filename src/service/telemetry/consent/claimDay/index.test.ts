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
	lastHandledDay: "2026-12-03",
};

let home: string;
const settingPath = () => path.join(home, "telemetry.json");
const readSaved = async () => JSON.parse(await readFile(settingPath(), "utf8"));

beforeEach(async () => {
	home = await mkdtemp(path.join(tmpdir(), "aide-claim-"));
	vi.stubEnv("AIDEMD_HOME", home);
	vi.resetModules();
});

afterEach(async () => {
	vi.doUnmock("node:fs/promises");
	vi.unstubAllEnvs();
	await rm(home, { recursive: true, force: true });
});

describe("claimDay", () => {
	it("moves lastHandledDay forward, changing nothing else", async () => {
		await writeFile(settingPath(), JSON.stringify(shownOn), "utf8");
		const { default: claimDay } = await import("./index.js");

		expect(await claimDay({ day: "2026-12-04" })).toEqual({ claimed: true });

		expect(await readSaved()).toEqual({ ...shownOn, lastHandledDay: "2026-12-04" });
	});

	it("claims onto a null lastHandledDay", async () => {
		await writeFile(settingPath(), JSON.stringify({ ...shownOn, lastHandledDay: null }), "utf8");
		const { default: claimDay } = await import("./index.js");

		expect(await claimDay({ day: "2026-12-02" })).toEqual({ claimed: true });

		expect((await readSaved()).lastHandledDay).toBe("2026-12-02");
	});

	it.each(["2026-12-03", "2026-12-02", "2025-12-31"])("never moves back or sideways with %s", async (day) => {
		await writeFile(settingPath(), JSON.stringify(shownOn), "utf8");
		const before = await stat(settingPath());
		const { default: claimDay } = await import("./index.js");

		expect(await claimDay({ day })).toEqual({ claimed: false });

		expect(await readSaved()).toEqual(shownOn);
		expect((await stat(settingPath())).mtimeMs).toBe(before.mtimeMs);
	});

	it("reports only one of two overlapping claims of the same day as claimed", async () => {
		await writeFile(settingPath(), JSON.stringify(shownOn), "utf8");
		const { default: claimDay } = await import("./index.js");

		const results = await Promise.all([claimDay({ day: "2026-12-04" }), claimDay({ day: "2026-12-04" })]);

		expect(results.filter((result) => result.claimed)).toHaveLength(1);
		expect((await readSaved()).lastHandledDay).toBe("2026-12-04");
	});

	it("rejects when the write fails", async () => {
		await writeFile(settingPath(), JSON.stringify(shownOn), "utf8");
		vi.doMock("node:fs/promises", async (importOriginal) => ({
			...(await importOriginal<typeof import("node:fs/promises")>()),
			rename: vi.fn().mockRejectedValue(Object.assign(new Error("EACCES"), { code: "EACCES" })),
		}));
		const { default: claimDay } = await import("./index.js");

		await expect(claimDay({ day: "2026-12-04" })).rejects.toThrow("EACCES");
		expect((await readSaved()).lastHandledDay).toBe("2026-12-03");
	});
});
