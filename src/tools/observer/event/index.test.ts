import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";

const { mockRecord } = vi.hoisted(() => ({ mockRecord: vi.fn() }));

vi.mock("@/service/observer/event/record/index.js", () => ({ default: mockRecord }));
vi.mock("node:os", async (importOriginal) => {
	const actual = await importOriginal<typeof import("node:os")>();
	return { ...actual, homedir: vi.fn(() => actual.homedir()) };
});

import { homedir } from "node:os";
import resolveEventLog from "@/util/runtimePaths/resolveEventLog/index.js";
import parseSessionTag from "@/service/observer/event/shared/parseSessionTag/index.js";
import event from "./index.js";

describe("event", () => {
	beforeEach(() => {
		vi.clearAllMocks();
	});

	it("passes the input through untouched with projectRoot set to root", async () => {
		mockRecord.mockResolvedValue({ logged: "written", delivered: true, previouslyEnded: false });
		const input = { kind: "release", version: "1.2.3", extra: "kept as is" };

		await event({ root: "/project", input });

		expect(mockRecord).toHaveBeenCalledTimes(1);
		expect(mockRecord).toHaveBeenCalledWith({ projectRoot: "/project", input });
		expect(mockRecord.mock.calls[0][0].input).toBe(input);
	});

	it("replies with formatReply's line for the outcome", async () => {
		mockRecord.mockResolvedValue({
			logged: "written",
			delivered: false,
			previouslyEnded: false,
			sessionId: "2026-11-25T10-00-00Z-ab12",
		});

		const reply = await event({ root: "/project", input: {} });

		expect(reply).toBe("recorded; observer not running [observer-session 2026-11-25T10-00-00Z-ab12]");
	});

	it("appends the previously-ended clause when the outcome carries the flag", async () => {
		mockRecord.mockResolvedValue({
			logged: "written",
			delivered: true,
			previouslyEnded: true,
			sessionId: "2026-11-25T10-00-00Z-ab12",
		});

		const reply = await event({ root: "/project", input: {} });

		expect(reply).toBe(
			"recorded; previously ended: run aide_observer_start before anything else [observer-session 2026-11-25T10-00-00Z-ab12]",
		);
	});
});

describe("event with the real recorder", () => {
	const REFUSAL = "refused: a move is recorded by aide_move itself, never reported; nothing recorded";
	let home: string;
	let appData: string;
	let project: string;

	beforeEach(async () => {
		const real = await vi.importActual<typeof import("@/service/observer/event/record/index.js")>(
			"@/service/observer/event/record/index.js",
		);
		mockRecord.mockImplementation(real.default);
		home = await mkdtemp(path.join(tmpdir(), "aide-event-home-"));
		appData = await mkdtemp(path.join(tmpdir(), "aide-event-appdata-"));
		project = await mkdtemp(path.join(tmpdir(), "aide-event-project-"));
		vi.mocked(homedir).mockReturnValue(home);
		vi.stubEnv("AIDEMD_HOME", path.join(appData, "aidemd"));
	});

	afterEach(async () => {
		vi.unstubAllEnvs();
		await Promise.all([home, appData, project].map((folder) => rm(folder, { recursive: true, force: true })));
	});

	it("refuses a reported move with the line that says moves record themselves, and records nothing for it", async () => {
		const reply = await event({ root: project, input: { kind: "folder_moved", from: "src/a", to: "src/b" } });

		expect(reply.startsWith(`${REFUSAL} [observer-session `)).toBe(true);
		expect(reply).not.toContain("observer not running");
		const sessionId = parseSessionTag(reply)!;
		const file = resolveEventLog({ projectRoot: project, sessionId });
		await expect(readFile(file, "utf-8")).rejects.toMatchObject({ code: "ENOENT" });
	});

	it("records the next report after a refused move", async () => {
		const refused = await event({ root: project, input: { kind: "folder_moved", from: "src/a", to: "src/b" } });
		const sessionId = parseSessionTag(refused)!;

		const reply = await event({ root: project, input: { kind: "session_started" } });

		expect(reply.startsWith("recorded")).toBe(true);
		const lines = (await readFile(resolveEventLog({ projectRoot: project, sessionId }), "utf-8")).split("\n").filter(Boolean);
		expect(lines).toHaveLength(1);
		expect(JSON.parse(lines[0])).toMatchObject({ kind: "session_started" });
		expect(lines[0]).not.toContain("folder_moved");
	});
});
