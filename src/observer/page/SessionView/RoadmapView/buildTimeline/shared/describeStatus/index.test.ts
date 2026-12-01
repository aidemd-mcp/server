import { describe, expect, it } from "vitest";
import describeStatus from "./index.js";

describe("describeStatus", () => {
	it.each([
		["backlog", "Backlog", "backlog"],
		["in-progress", "In Progress", "progress"],
		["done", "Done", "done"],
	] as const)("epic %s", (status, word, tone) => {
		expect(describeStatus({ kind: "epic", status })).toEqual({ word, tone });
	});

	it.each([
		["planned", "Planned", "planned"],
		["active", "Active", "active"],
		["closed", "Closed", "closed"],
		["unknown", "Unknown status", "unknown"],
	] as const)("sprint %s", (status, word, tone) => {
		expect(describeStatus({ kind: "sprint", status })).toEqual({ word, tone });
	});
});
