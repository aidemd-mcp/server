import { describe, expect, it } from "vitest";
import type { BoardUnavailable } from "@/types/index.js";
import buildPlanningNotice from "./index.js";

const READ_AT = new Date(2026, 10, 23, 14, 31, 2).toISOString();

function unavailable({ reason, detail }: { reason: BoardUnavailable["reason"]; detail: string }): BoardUnavailable {
	return { state: "unavailable", reason, detail, hint: "Report the folder." };
}

describe("buildPlanningNotice", () => {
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
