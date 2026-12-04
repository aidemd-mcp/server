import { describe, it, expect } from "vitest";
import findForcedOff from "./index.js";

describe("findForcedOff", () => {
	it.each([
		[{ DO_NOT_TRACK: "1" }, "do-not-track"],
		[{ AIDEMD_TELEMETRY_DISABLED: "1" }, "aidemd-disabled"],
		[{ DO_NOT_TRACK: "1", AIDEMD_TELEMETRY_DISABLED: "1" }, "do-not-track"],
		[{ DO_NOT_TRACK: "0", AIDEMD_TELEMETRY_DISABLED: "true" }, "aidemd-disabled"],
		[{ DO_NOT_TRACK: "", AIDEMD_TELEMETRY_DISABLED: "false" }, null],
		[{}, null],
	])("reads %j as %s", (env, expected) => {
		expect(findForcedOff(env)).toBe(expected);
	});
});
