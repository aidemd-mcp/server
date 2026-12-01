import { describe, expect, it } from "vitest";
import listEpicOptions from "@/service/observer/kanban/backlog/read/listEpicOptions/index.js";
import type { EpicNote } from "@/service/observer/kanban/types/index.js";

/** A readable epic note. */
function makeEpic(slug: string, title: string, status: "open" | "done" = "open"): EpicNote {
	return { state: "readable", slug, title, status };
}

describe("listEpicOptions", () => {
	it("lists no option for no note", () => {
		expect(listEpicOptions([])).toEqual([]);
	});

	it("lists every epic note, done ones included, by title", () => {
		expect(listEpicOptions([makeEpic("zeta", "Billing"), makeEpic("alpha", "Zebra", "done"), makeEpic("mid", "Auth")])).toEqual([
			{ slug: "mid", title: "Auth" },
			{ slug: "zeta", title: "Billing" },
			{ slug: "alpha", title: "Zebra" },
		]);
	});

	it("titles an unreadable note by its slug and sorts it with the rest", () => {
		expect(listEpicOptions([makeEpic("b", "Beta"), { state: "unreadable", slug: "aaa", reason: "no frontmatter" }])).toEqual([
			{ slug: "aaa", title: "aaa" },
			{ slug: "b", title: "Beta" },
		]);
	});

	it("breaks a title tie by slug", () => {
		expect(listEpicOptions([makeEpic("two", "Same"), makeEpic("one", "Same")]).map((option) => option.slug)).toEqual(["one", "two"]);
	});

	it("does not mutate its input", () => {
		const notes = [makeEpic("b", "B"), makeEpic("a", "A")];

		listEpicOptions(notes);

		expect(notes.map((note) => note.slug)).toEqual(["b", "a"]);
	});
});
