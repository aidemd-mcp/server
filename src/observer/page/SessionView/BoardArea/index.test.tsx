import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { BacklogResult, RoadmapResult } from "@/types/index.js";
import type { BoardModel, BoardView, PlanningState } from "@/observer/page/types/index.js";
import usePlanningRead from "./usePlanningRead/index.js";
import BoardArea from "./index.js";

vi.mock("./usePlanningRead/index.js", () => ({ default: vi.fn() }));

const BOARD: BoardModel = {
	kind: "board",
	toolbar: { kind: "none", next: null },
	countLine: "0 tasks · 0 linked to this session",
	columns: [{ id: "todo", name: "Todo", total: 0, cap: 8, tasks: [] }],
};

const NEVER_LOCATED: BoardModel = { kind: "unavailable", tone: "calm", heading: "Board unavailable", text: "No kanban folder.", meta: null };
const FAILED: BoardModel = { kind: "unavailable", tone: "err", heading: "Board can't load right now", text: "Unreachable.", meta: "last try 14:02" };

const BACKLOG: BacklogResult = {
	state: "available",
	kanbanTag: "app",
	groups: [],
	unknownSprint: [],
	unassigned: [{ slug: "fix-it", title: "Fix it", priority: "p1", type: "bug", marks: [] }] as never,
	unreadableSprints: [],
} as never;

const ROADMAP: RoadmapResult = { state: "available", kanbanTag: "app", sections: [], unplanned: [], unrankedUnplanned: [{ slug: "lone", title: "Lone task", priority: "p2", type: "bug", marks: [] }] as never };

function draw({ board = BOARD, view = "board" as BoardView, planning = { state: "idle" } as PlanningState } = {}): string {
	vi.mocked(usePlanningRead).mockReturnValue(planning);
	return renderToStaticMarkup(
		<BoardArea board={board} view={view} onView={() => undefined} expanded={new Set()} onToggle={() => undefined} onOpen={() => undefined} token="tok" projectKey="k" statusAt={null} />,
	);
}

beforeEach(() => {
	vi.mocked(usePlanningRead).mockReset();
});

describe("BoardArea", () => {
	it("draws the switch over the board with Board pressed", () => {
		const html = draw();
		expect(html).toContain('aria-label="Board view"');
		expect(html).toMatch(/aria-pressed="true">Board</);
		expect(html).toContain('<div class="av-board">');
	});

	it("reads the selected view with the link's token, project and status time", () => {
		draw({ view: "roadmap", planning: { state: "loading" } });
		expect(usePlanningRead).toHaveBeenCalledWith({ view: "roadmap", token: "tok", projectKey: "k", statusAt: null });
	});

	it("covers the whole area with the calm notice, switch hidden, when the board was never located", () => {
		const html = draw({ board: NEVER_LOCATED, view: "roadmap", planning: { state: "loading" } });
		expect(html).toContain("Board unavailable");
		expect(html).not.toContain("Board view");
		expect(html).not.toContain("Loading");
	});

	it("keeps the switch when the board failed, with the board's error notice under it", () => {
		const html = draw({ board: FAILED });
		expect(html).toContain("Board view");
		expect(html).toContain("Board can&#x27;t load right now");
	});

	it("says Loading… inside the view while a planning read has no data", () => {
		const html = draw({ view: "backlog", planning: { state: "loading" } });
		expect(html).toContain("Loading…");
		expect(html).toMatch(/aria-pressed="true">Backlog</);
		expect(html).not.toContain("av-board");
	});

	it("builds the Backlog from a ready read and opens its tasks", () => {
		const html = draw({ view: "backlog", planning: { state: "ready", data: BACKLOG, refreshing: false } });
		expect(html).toContain("Fix it");
		expect(html).toContain("Unassigned");
	});

	it("builds the Roadmap from a ready read", () => {
		const html = draw({ view: "roadmap", planning: { state: "ready", data: ROADMAP, refreshing: true } });
		expect(html).toContain("Lone task");
	});

	it("draws the not-set-up notice with the reader's hint in the view only", () => {
		const html = draw({ view: "epics", planning: { state: "ready", data: { state: "not-set-up", hint: "Run /aide:upgrade." }, refreshing: false } });
		expect(html).toContain("Sprints not set up");
		expect(html).toContain("Run /aide:upgrade.");
		expect(html).toContain("Board view");
	});

	it("draws the no-roadmap notice", () => {
		const html = draw({ view: "roadmap", planning: { state: "ready", data: { state: "no-roadmap", kanbanTag: "app", detail: "roadmap.md is missing" }, refreshing: false } });
		expect(html).toContain("No roadmap yet");
		expect(html).toContain("roadmap.md is missing");
	});

	it("draws a failed read with no data as an error notice inside the view", () => {
		const html = draw({ view: "epics", planning: { state: "error", message: "Observer unreachable", data: null } });
		expect(html).toContain('role="status"');
		expect(html).toContain("Observer unreachable");
		expect(html).toContain("Board view");
	});

	it("keeps drawing the last data when a re-read failed", () => {
		const html = draw({ view: "backlog", planning: { state: "error", message: "boom", data: BACKLOG } });
		expect(html).toContain("Fix it");
		expect(html).not.toContain("boom");
	});

	it("has no write control: only the switch, task rows and the sprint control are buttons", () => {
		const html = draw({ view: "backlog", planning: { state: "ready", data: BACKLOG, refreshing: false } });
		expect(html).not.toMatch(/draggable|Start sprint|Close sprint|Move/);
	});
});
