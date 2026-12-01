import { describe, expect, it } from "vitest";
import type { SprintGroup } from "@/types/index.js";
import orderGroups from "./index.js";

/** A group of an epic by slug (null for No epic); the epic carries only what the ordering reads. */
function group(slug: string | null): SprintGroup {
	return { epic: slug === null ? null : { state: "readable", slug, title: slug, status: "unknown", done: 0, total: 0, derived: "backlog" }, tasks: [] };
}

const slugs = (groups: SprintGroup[]) => groups.map((entry) => entry.epic?.slug ?? null);
const READ = [group("auth"), group("billing"), group("search"), group(null)];

describe("orderGroups", () => {
	it("puts the clicked epic first and keeps the rest in the read's order", () => {
		expect(slugs(orderGroups({ groups: READ, epic: "search" }))).toEqual(["search", "auth", "billing", null]);
	});

	it("puts the No epic group first for null, the rest in the read's order", () => {
		expect(slugs(orderGroups({ groups: READ, epic: null }))).toEqual([null, "auth", "billing", "search"]);
	});

	it("keeps the read's order for an absent epic", () => {
		expect(slugs(orderGroups({ groups: READ, epic: undefined }))).toEqual(["auth", "billing", "search", null]);
	});

	it("puts No epic last even when the read did not", () => {
		expect(slugs(orderGroups({ groups: [group(null), group("auth")], epic: undefined }))).toEqual(["auth", null]);
	});

	it("changes nothing for an epic the sprint has no group for, and does not mutate its input", () => {
		const input = [...READ];
		expect(slugs(orderGroups({ groups: input, epic: "ghost" }))).toEqual(["auth", "billing", "search", null]);
		expect(input).toEqual(READ);
	});
});
