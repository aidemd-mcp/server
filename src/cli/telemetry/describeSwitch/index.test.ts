import { describe, it, expect } from "vitest";
import describeSwitch from "./index.js";
import type { DecidedBy } from "@/service/telemetry/types/index.js";

// Typed as a full Record so a new DecidedBy value fails to compile until it is listed here.
const EXPECTED: Record<DecidedBy, string> = {
	"do-not-track": "DO_NOT_TRACK is set",
	"aidemd-disabled": "AIDEMD_TELEMETRY_DISABLED is set",
	ci: "CI detected",
	"non-interactive": "not an interactive terminal",
	"notice-not-shown": "notice not shown yet",
	"notice-this-run": "notice shown today",
	"setting-off": "per-user setting: off",
	"setting-on": "per-user setting: on",
};

describe("describeSwitch", () => {
	it.each(Object.entries(EXPECTED) as [DecidedBy, string][])("labels %s", (decidedBy, label) => {
		expect(describeSwitch(decidedBy)).toBe(label);
	});
});
