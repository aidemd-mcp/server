import { beforeEach, describe, expect, it, vi } from "vitest";
import type { ServerResponse } from "node:http";
import type { ObserverContext } from "../../types/index.js";
import sendPlanningRead from "./index.js";

const KEY = "alpha-aaaaaa";
const NO_ROOT_KEY = "gamma-cccccc";

const STARTED = {
	v: 1,
	ts: "2026-01-01T00:00:00.000Z",
	sessionId: "a",
	seq: 1,
	pid: 1,
	kind: "session_started",
	projectRoot: "/project",
	kanbanTag: "tag",
};

const HELD: Record<string, unknown[]> = {
	[KEY]: [{ projectKey: KEY, sessionId: "a", events: [STARTED] }],
	[NO_ROOT_KEY]: [{ projectKey: NO_ROOT_KEY, sessionId: "g", events: [{ ...STARTED, sessionId: "g", projectRoot: undefined }] }],
};

const read = vi.fn();

async function call({ project = KEY }: { project?: string } = {}): Promise<{ status: number; body: Record<string, unknown> }> {
	const sent = { status: 0, body: "" };
	const res = {
		writeHead: (status: number) => {
			sent.status = status;
		},
		end: (body: string) => {
			sent.body = body;
		},
	} as unknown as ServerResponse;
	const ctx = {
		kanbanOverride: { projectKey: KEY, kanbanPath: "/override" },
		store: { sessions: ({ projectKey }: { projectKey?: string } = {}) => (projectKey === undefined ? [] : (HELD[projectKey] ?? [])) },
	} as unknown as ObserverContext;
	await sendPlanningRead({ res, params: { project }, ctx, read });
	return { status: sent.status, body: JSON.parse(sent.body) };
}

describe("sendPlanningRead", () => {
	beforeEach(() => {
		vi.clearAllMocks();
	});

	it("reads with the reported location, the override and the reported root, and sends the result as 200 data", async () => {
		read.mockResolvedValue({ state: "available" });

		expect(await call()).toEqual({ status: 200, body: { data: { state: "available" } } });
		expect(read).toHaveBeenCalledWith({ reported: { kanbanTag: "tag" }, kanbanOverride: "/override", projectRoot: "/project" });
	});

	it.each([
		{ state: "unavailable", reason: "no-brain-config", detail: "d", hint: "h" },
		{ state: "not-set-up" },
		{ state: "no-roadmap" },
	])("sends $state as 200 data, not an error", async (result) => {
		read.mockResolvedValue(result);

		expect(await call()).toEqual({ status: 200, body: { data: result } });
	});

	it("answers 200 board-read-failed with the error message when the read throws", async () => {
		read.mockRejectedValue(new Error("boom"));

		const { status, body } = await call();

		expect(status).toBe(200);
		expect(body.data).toMatchObject({ state: "unavailable", reason: "board-read-failed", detail: "boom" });
	});

	it("answers 404 and reads nothing for a project that reported no root", async () => {
		const { status, body } = await call({ project: NO_ROOT_KEY });

		expect(status).toBe(404);
		expect((body.error as { message: string }).message).toContain("reported its project root");
		expect(read).not.toHaveBeenCalled();
	});

	it("answers 404 No such project for an unheld or invalid key and reads nothing", async () => {
		for (const project of ["delta-dddddd", "../x"]) {
			const { status, body } = await call({ project });

			expect(status).toBe(404);
			expect((body.error as { message: string }).message).toBe("No such project.");
		}
		expect(read).not.toHaveBeenCalled();
	});
});
