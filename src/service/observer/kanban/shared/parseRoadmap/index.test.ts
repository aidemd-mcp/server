import { describe, expect, it } from "vitest";
import parseRoadmap from "@/service/observer/kanban/shared/parseRoadmap/index.js";

describe("parseRoadmap", () => {
	it("reads sections, ranked links and the Unplanned list in order", () => {
		const parsed = parseRoadmap(
			[
				"# Roadmap",
				"",
				"## [[epics/auth|Authentication]]",
				"1. [[auth-schema]] first",
				"2. [[todo/login-form|Login form]]",
				"",
				"## Billing",
				"1. [[invoice-pdf.md]]",
				"",
				"## UNPLANNED ",
				"1. [[misc#top]]",
			].join("\n"),
		);

		expect(parsed).toEqual({
			sections: [
				{ epicSlug: "auth", entries: ["auth-schema", "login-form"] },
				{ epicSlug: "Billing", entries: ["invoice-pdf"] },
			],
			unplanned: ["misc"],
		});
	});

	it.each([
		["a numbered item without a link", "## [[epics/a]]\n1. just words"],
		["a bullet item", "## [[epics/a]]\n- [[x]]"],
		["an item before any heading", "1. [[x]]\n## [[epics/a]]"],
		["an empty link", "## [[epics/a]]\n1. [[]]"],
	])("ignores %s", (_name, markdown) => {
		expect(parseRoadmap(markdown)).toEqual({ sections: [{ epicSlug: "a", entries: [] }], unplanned: [] });
	});

	it("takes the first link of a heading and an item, handles CRLF, and never throws on empty input", () => {
		expect(parseRoadmap("## [[epics/a]] and [[epics/b]]\r\n 3. [[x]] then [[y]]\r\n")).toEqual({
			sections: [{ epicSlug: "a", entries: ["x"] }],
			unplanned: [],
		});
		expect(parseRoadmap("")).toEqual({ sections: [], unplanned: [] });
	});
});
