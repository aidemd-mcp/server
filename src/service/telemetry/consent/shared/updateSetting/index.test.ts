import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { mkdtemp, readdir, readFile, rm, stat, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import parseSetting from "@/service/telemetry/consent/shared/parseSetting/index.js";

const renameControl = vi.hoisted(() => ({ failWith: null as Error | null }));

vi.mock("node:fs/promises", async (importOriginal) => {
	const actual = await importOriginal<typeof import("node:fs/promises")>();
	return {
		...actual,
		rename: vi.fn(async (...args: Parameters<typeof actual.rename>) => {
			if (renameControl.failWith) throw renameControl.failWith;
			return actual.rename(...args);
		}),
	};
});

const { default: updateSetting } = await import("./index.js");

const base = {
	version: 1 as const,
	noticeShownAt: "2026-12-01T10:02:11.000Z",
	enabled: true,
	enabledSince: "2026-12-01",
	disabledBy: null,
	installId: "8b0c5f0e-3c1e-4a57-9b1d-2f1f6e0a4c3d",
	lastHandledDay: null,
};

let home: string;
let settingFile: string;

beforeEach(async () => {
	home = await mkdtemp(path.join(tmpdir(), "aide-updatesetting-"));
	settingFile = path.join(home, "telemetry.json");
	vi.stubEnv("AIDEMD_HOME", home);
	renameControl.failWith = null;
});

afterEach(async () => {
	vi.unstubAllEnvs();
	await rm(home, { recursive: true, force: true });
});

describe("updateSetting", () => {
	it("creates the file from the defaults when none exists", async () => {
		const result = await updateSetting({ change: (current) => ({ ...current, enabled: true }) });

		expect(result.enabled).toBe(true);
		expect(parseSetting(await readFile(settingFile, "utf8"))).toEqual(result);
	});

	it("writes 2-space JSON with a trailing newline that parses back to the same setting", async () => {
		const result = await updateSetting({ change: () => base });

		const text = await readFile(settingFile, "utf8");
		expect(text).toBe(`${JSON.stringify(base, null, 2)}\n`);
		expect(parseSetting(text)).toEqual(result);
	});

	it("applies two calls started without awaiting, in order", async () => {
		const first = updateSetting({ change: (current) => ({ ...current, ...base, lastHandledDay: "2026-12-02" }) });
		const second = updateSetting({
			change: (current) => ({ ...current, lastHandledDay: `${current.lastHandledDay}+second` as string }),
		});

		await Promise.all([first, second]);

		expect((await first).lastHandledDay).toBe("2026-12-02");
		expect((await second).lastHandledDay).toBe("2026-12-02+second");
	});

	it("leaves the file's bytes and mtime untouched when the change returns null", async () => {
		await updateSetting({ change: () => base });
		const before = await stat(settingFile);
		const bytes = await readFile(settingFile, "utf8");

		const result = await updateSetting({ change: () => null });

		const after = await stat(settingFile);
		expect(result).toEqual(base);
		expect(await readFile(settingFile, "utf8")).toBe(bytes);
		expect(after.mtimeMs).toBe(before.mtimeMs);
	});

	it("writes nothing when the change returns null and no file exists", async () => {
		await updateSetting({ change: () => null });

		expect((await readdir(home)).filter((name) => name.startsWith("telemetry.json"))).toEqual([]);
	});

	it("reads the file fresh on each turn", async () => {
		await updateSetting({ change: () => base });
		await writeFile(settingFile, JSON.stringify({ ...base, lastHandledDay: "2026-12-09" }), "utf8");

		const seen: Array<string | null> = [];
		await updateSetting({
			change: (current) => {
				seen.push(current.lastHandledDay);
				return null;
			},
		});

		expect(seen).toEqual(["2026-12-09"]);
	});

	it("rejects on a failed rename, leaves no .tmp file, and the next call still succeeds", async () => {
		renameControl.failWith = Object.assign(new Error("disk says no"), { code: "ENOSPC" });

		await expect(updateSetting({ change: () => base })).rejects.toThrow("disk says no");

		expect((await readdir(home)).filter((name) => name.endsWith(".tmp"))).toEqual([]);

		renameControl.failWith = null;
		const result = await updateSetting({ change: () => base });

		expect(result).toEqual(base);
		expect(parseSetting(await readFile(settingFile, "utf8"))).toEqual(base);
	});

	it("does not break the chain when a change throws", async () => {
		const failing = updateSetting({
			change: () => {
				throw new Error("bad change");
			},
		});
		const following = updateSetting({ change: () => base });

		await expect(failing).rejects.toThrow("bad change");
		await expect(following).resolves.toEqual(base);
	});
});
