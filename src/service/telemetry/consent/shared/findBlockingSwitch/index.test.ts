import { describe, it, expect } from "vitest";
import findBlockingSwitch from "./index.js";

describe("findBlockingSwitch", () => {
	it.each([
		["DO_NOT_TRACK beats everything", { DO_NOT_TRACK: "1", AIDEMD_TELEMETRY_DISABLED: "1", CI: "1" }, false, "do-not-track"],
		["AIDEMD beats CI and non-interactive", { AIDEMD_TELEMETRY_DISABLED: "1", CI: "1" }, false, "aidemd-disabled"],
		["CI beats non-interactive", { CI: "1" }, false, "ci"],
		["non-interactive alone", {}, false, "non-interactive"],
		["nothing blocks an interactive clean run", {}, true, null],
		["a CI marker blocks an interactive run", { GITHUB_ACTIONS: "true" }, true, "ci"],
	] as const)("%s", (_name, env, interactive, expected) => {
		expect(findBlockingSwitch({ interactive, env })).toBe(expected);
	});
});
