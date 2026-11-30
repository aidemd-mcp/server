import { describe, it, expect } from "vitest";
import type { Blocker } from "../types/index.js";
import describeBlockers from "./index.js";

const CLOSING =
	"To clear a plan, brief or todo list first: set it to abandoned with aide_frontmatter unless it is already completed or abandoned, then remove it with aide_cleanup; a brief goes with its plan.";

describe("describeBlockers", () => {
	it("returns nothing for no blockers", () => {
		expect(describeBlockers({ blockers: [] })).toEqual([]);
	});

	it.each<[Blocker["why"], string, boolean]>([
		["plan", "a/plan.aide is a plan", true],
		["brief", "a/plan.aide is a brief", true],
		["todo", "a/plan.aide is a todo list", true],
		["not-a-spec", "a/plan.aide is not an intent spec", false],
		["link", "a/plan.aide is a link", false],
		["unreadable", "a/plan.aide cannot be read", false],
		["unknown-type", "a/plan.aide is of a kind that cannot be told", false],
		["hidden-folder", "a/plan.aide is a hidden folder", false],
		["build-or-dependency", "a/plan.aide is a build or dependency entry", false],
		["approved", "a/plan.aide is approved", false],
		["no-approval", "a/plan.aide records no approval, which counts as approved", false],
		["approval-unreadable", "the approval of a/plan.aide cannot be read", false],
	])("words %s, closing line only for plan, brief or todo", (why, line, closes) => {
		const lines = describeBlockers({ blockers: [{ path: "a/plan.aide", why }] });
		expect(lines).toEqual(closes ? [line, CLOSING] : [line]);
	});

	it("gives one line per blocker in order and one closing line however many plans", () => {
		const lines = describeBlockers({
			blockers: [
				{ path: "x", why: "link" },
				{ path: "p", why: "plan" },
				{ path: "b", why: "brief" },
				{ path: "t", why: "todo" },
			],
		});
		expect(lines).toEqual(["x is a link", "p is a plan", "b is a brief", "t is a todo list", CLOSING]);
	});
});
