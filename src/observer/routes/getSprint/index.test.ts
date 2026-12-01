import { beforeEach, describe, expect, it, vi } from "vitest";
import type { ServerResponse } from "node:http";
import type { ObserverContext, RouteInput } from "../../types/index.js";

vi.mock("@/service/observer/kanban/sprint/read/index.js", () => ({ default: vi.fn() }));

import readSprint from "@/service/observer/kanban/sprint/read/index.js";
import getSprint from "./index.js";

const mockRead = readSprint as ReturnType<typeof vi.fn>;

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

async function call({ project = KEY, name = "s3" }: { project?: string; name?: string } = {}): Promise<{ status: number; body: Record<string, unknown> }> {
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
	await getSprint({ req: {} as RouteInput["req"], res, url: new URL("http://127.0.0.1/"), params: { project, name }, ctx });
	return { status: sent.status, body: JSON.parse(sent.body) };
}

describe("getSprint", () => {
	beforeEach(() => {
		vi.clearAllMocks();
	});

	it("reads with the name, the project's reported location, its root and the override, and answers 200 with the result", async () => {
		mockRead.mockResolvedValue({ state: "available" });

		expect(await call({ name: "s 3" })).toEqual({ status: 200, body: { data: { state: "available" } } });
		expect(mockRead).toHaveBeenCalledWith({ reported: { kanbanTag: "tag" }, kanbanOverride: "/override", projectRoot: "/project", name: "s 3" });
	});

	it.each([
		{ state: "unavailable", reason: "no-brain-config", detail: "d", hint: "h" },
		{ state: "not-found", name: "s3" },
		{ state: "refused", name: "s3", detail: "not one file-name segment" },
	])("answers 200 with a $state result", async (result) => {
		mockRead.mockResolvedValue(result);

		expect(await call()).toEqual({ status: 200, body: { data: result } });
	});

	it("answers 200 board-read-failed when the read throws", async () => {
		mockRead.mockRejectedValue(new Error("boom"));

		const { status, body } = await call();

		expect(status).toBe(200);
		expect(body.data).toMatchObject({ state: "unavailable", reason: "board-read-failed", detail: "boom" });
	});

	it("answers 404 for a project that reported no root and reads nothing", async () => {
		const { status } = await call({ project: NO_ROOT_KEY });

		expect(status).toBe(404);
		expect(mockRead).not.toHaveBeenCalled();
	});

	it("answers 404 No such project for an unheld key and reads nothing", async () => {
		const { status, body } = await call({ project: "delta-dddddd" });

		expect(status).toBe(404);
		expect((body.error as { message: string }).message).toBe("No such project.");
		expect(mockRead).not.toHaveBeenCalled();
	});
});
