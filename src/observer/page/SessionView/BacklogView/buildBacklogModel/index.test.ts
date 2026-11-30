import { describe, expect, it } from "vitest";
import type { AvailableBacklog, BoardTask } from "@/types/index.js";
import buildBacklogModel from "./index.js";

function task({ slug, epic, marks }: { slug: string; epic?: string; marks?: Extract<BoardTask, { state: "readable" }>["marks"] }): BoardTask {
	return { state: "readable", slug, column: "backlog", title: `Title of ${slug}`, priority: "p1", tags: [], inSession: false, ...(epic === undefined ? {} : { epic }), ...(marks === undefined ? {} : { marks }) };
}

function backlog(overrides: Partial<AvailableBacklog> = {}): AvailableBacklog {
	return { state: "available", kanbanTag: "proj", groups: [], unknownSprint: [], unassigned: [], unreadableSprints: [], ...overrides };
}

describe("buildBacklogModel", () => {
	it("keeps the sprints in result order with their badge, dates, goal and count", () => {
		const model = buildBacklogModel({
			result: backlog({
				groups: [
					{ sprint: { name: "s2", goal: "Ship it", start: "2026-11-23", end: "2026-12-06", status: "active" }, tasks: [task({ slug: "a" }), task({ slug: "b" })] },
					{ sprint: { name: "s3", status: "planned" }, tasks: [task({ slug: "c" })] },
				],
			}),
		});
		expect(model.groups.map((group) => [group.heading, group.badge, group.dates, group.goal, group.countLine])).toEqual([
			["s2", "Active", "23 Nov – 6 Dec", "Ship it", "2 tasks"],
			["s3", "Planned", null, null, "1 task"],
			["Unassigned", null, null, null, "0 tasks"],
		]);
		expect(model.groups[0]?.sprint).toBe("s2");
		expect(model.groups[2]?.sprint).toBeNull();
	});

	it("adds the unknown-sprint group only when it has tasks, before Unassigned", () => {
		const withUnknown = buildBacklogModel({ result: backlog({ unknownSprint: [task({ slug: "x" })], unassigned: [task({ slug: "y" })] }) });
		expect(withUnknown.groups.map((group) => group.heading)).toEqual(["Tagged for an unknown sprint", "Unassigned"]);
		expect(buildBacklogModel({ result: backlog() }).groups.map((group) => group.heading)).toEqual(["Unassigned"]);
	});

	it("builds rows with slug, title, priority, epic and the marks as chips", () => {
		const model = buildBacklogModel({ result: backlog({ unassigned: [task({ slug: "a", epic: "auth", marks: ["unranked", "unknown-epic"] })] }) });
		expect(model.groups[0]?.rows).toEqual([
			{ slug: "a", title: "Title of a", priority: "p1", epic: "auth", chips: ["Unranked", "Unknown epic"], unreadable: null },
		]);
	});

	it("keeps an unreadable task's slug as its title and carries the reason", () => {
		const broken: BoardTask = { state: "unreadable", slug: "broken", column: "backlog", reason: "bad YAML", inSession: false };
		const model = buildBacklogModel({ result: backlog({ unassigned: [broken] }) });
		expect(model.groups[0]?.rows[0]).toEqual({ slug: "broken", title: "broken", priority: null, epic: null, chips: [], unreadable: "bad YAML" });
	});

	it("gives each unreadable sprint note one line", () => {
		const model = buildBacklogModel({ result: backlog({ unreadableSprints: [{ name: "s1", reason: "no frontmatter" }, { name: "s9", reason: "bad dates" }] }) });
		expect(model.unreadable).toEqual(["s1: no frontmatter", "s9: bad dates"]);
	});
});
