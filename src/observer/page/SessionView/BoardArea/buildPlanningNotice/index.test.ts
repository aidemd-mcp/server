import { describe, expect, it } from "vitest";
import type { BoardUnavailable } from "@/types/index.js";
import buildPlanningNotice from "./index.js";

const READ_AT = new Date(2026, 10, 23, 14, 31, 2).toISOString();

function unavailable({ reason, detail }: { reason: BoardUnavailable["reason"]; detail: string }): BoardUnavailable {
	return { state: "unavailable", reason, detail, hint: "Report the folder." };
}

describe("buildPlanningNotice", () => {
	it("words a board in the old layout as calm and carries the reader's migrate hint", () => {
		expect(buildPlanningNotice({ result: { state: "not-set-up", hint: "Run /aide:upgrade." }, readAt: READ_AT })).toEqual({
			tone: "calm",
			icon: "folder-off",
			heading: "Sprints not set up",
			text: "Run /aide:upgrade.",
			meta: null,
		});
	});

	it("words a project with no roadmap as calm, with the reader's detail as meta", () => {
		expect(buildPlanningNotice({ result: { state: "no-roadmap", kanbanTag: "proj", detail: "roadmap.md is missing" }, readAt: READ_AT })).toEqual({
			tone: "calm",
			icon: "folder-off",
			heading: "No roadmap yet",
			text: "This project has no roadmap. The kanban agent writes it when epics or tasks are ranked.",
			meta: "roadmap.md is missing",
		});
	});

	it("gives an unavailable board the same words the board's own notice uses", () => {
		const notice = buildPlanningNotice({ result: unavailable({ reason: "no-kanban-tag", detail: "no session reported a kanban tag" }), readAt: READ_AT });
		expect(notice).toEqual({
			tone: "calm",
			icon: "folder-off",
			heading: "Board unavailable",
			text: "No session reported a kanban tag. Report the folder.",
			meta: null,
		});
	});

	it.each(["kanban-folder-missing", "board-read-failed"] as const)("words %s as an error notice with the last-try line", (reason) => {
		const notice = buildPlanningNotice({ result: unavailable({ reason, detail: "D:/brain/kanban" }), readAt: READ_AT });
		expect(notice).toMatchObject({ tone: "err", icon: "cloud-off", heading: "Board can't load right now" });
		expect(notice.text).toContain("D:/brain/kanban");
		expect(notice.meta).toContain("last try");
	});
});
