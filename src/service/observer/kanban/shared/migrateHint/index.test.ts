import { describe, it, expect } from "vitest";
import MIGRATE_HINT from "./index.js";

describe("MIGRATE_HINT", () => {
	it("is the exact migrate text, naming /aide:upgrade", () => {
		expect(MIGRATE_HINT).toBe(
			"This board still uses the old layout, with Backlog as a board column. Run /aide:upgrade to move it to sprints; until then Backlog, Epics and Roadmap are not available.",
		);
	});
});
