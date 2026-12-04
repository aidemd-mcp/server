import { describe, it, expect } from "vitest";
import formatUsage from "./index.js";

describe("formatUsage", () => {
	it("names every subcommand on one line", () => {
		expect(formatUsage()).toBe("Usage: aidemd-mcp telemetry [on|off|status|reset]");
	});
});
