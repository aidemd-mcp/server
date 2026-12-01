import { describe, expect, it } from "vitest";
import compareSprints from "@/service/observer/kanban/shared/compareSprints/index.js";
import type { Span } from "@/service/observer/kanban/types/index.js";

/** A sprint key. */
function makeKey(name: string, span: Span | null): { name: string; span: Span | null } {
	return { name, span };
}

describe("compareSprints", () => {
	it("orders by start, then name", () => {
		const keys = [
			makeKey("s3", { start: "2026-03-15", end: "2026-03-28" }),
			makeKey("b", { start: "2026-03-01", end: "2026-03-14" }),
			makeKey("a", { start: "2026-03-01", end: "2026-03-20" }),
		];

		expect([...keys].sort(compareSprints).map((key) => key.name)).toEqual(["a", "b", "s3"]);
	});

	it("puts sprints with no span after dated ones, by name", () => {
		const keys = [makeKey("z", null), makeKey("late", { start: "2030-01-01", end: "2030-01-02" }), makeKey("m", null)];

		expect([...keys].sort(compareSprints).map((key) => key.name)).toEqual(["late", "m", "z"]);
	});

	it("does not look at the end day", () => {
		const left = makeKey("a", { start: "2026-03-01", end: "2026-03-30" });
		const right = makeKey("b", { start: "2026-03-01", end: "2026-03-02" });

		expect(compareSprints(left, right)).toBeLessThan(0);
	});
});
