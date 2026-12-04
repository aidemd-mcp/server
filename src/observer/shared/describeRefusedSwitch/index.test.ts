import { describe, expect, it } from "vitest";
import describeRefusedSwitch from "./index.js";

describe("describeRefusedSwitch", () => {
	it.each([
		["do-not-track", "DO_NOT_TRACK"],
		["aidemd-disabled", "AIDEMD_TELEMETRY_DISABLED"],
		["ci", "CI"],
	] as const)("names %s as %s", (decidedBy, name) => {
		expect(describeRefusedSwitch({ decidedBy })).toBe(`Telemetry stays off: ${name} is set for the observer.`);
	});
});
