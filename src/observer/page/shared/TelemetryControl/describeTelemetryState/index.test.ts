import { describe, expect, it } from "vitest";
import type { TelemetryView } from "@/observer/types/index.js";
import describeTelemetryState from "./index.js";

function makeView(overrides: Partial<TelemetryView>): TelemetryView {
	return { allowed: false, decidedBy: "setting-off", enabled: false, disabledBy: "user", noticeShown: true, noticeText: "the notice", ...overrides };
}

describe("describeTelemetryState", () => {
	it("reads on, with the switch usable, when the observer may send", () => {
		const state = describeTelemetryState(makeView({ allowed: true, decidedBy: "setting-on", enabled: true, disabledBy: null }));
		expect(state).toEqual({ line: "Telemetry: on", toggle: "on", toggleDisabled: false, disabledReason: null });
	});

	it("reads off because of CI and disables the switch, naming CI", () => {
		const state = describeTelemetryState(makeView({ decidedBy: "ci", enabled: true, disabledBy: null }));
		expect(state.line).toBe("Telemetry: off — CI");
		expect(state.toggleDisabled).toBe(true);
		expect(state.disabledReason).toContain("CI");
	});

	it.each([
		["do-not-track", "DO_NOT_TRACK"],
		["aidemd-disabled", "AIDEMD_TELEMETRY_DISABLED"],
	] as const)("disables the switch and names %s", (decidedBy, name) => {
		const state = describeTelemetryState(makeView({ decidedBy, enabled: false, disabledBy: decidedBy }));
		expect(state.line).toBe(`Telemetry: off — ${name} is set for the observer`);
		expect(state.toggleDisabled).toBe(true);
		expect(state.disabledReason).toContain(name);
	});

	it("disables the switch, reason \"Read the notice first\", until the notice is acknowledged", () => {
		const state = describeTelemetryState(makeView({ decidedBy: "notice-not-shown", noticeShown: false, disabledBy: null }));
		expect(state).toEqual({ line: "Telemetry: off — notice not acknowledged yet", toggle: "off", toggleDisabled: true, disabledReason: "Read the notice first" });
	});

	it("enables the switch once the notice is acknowledged", () => {
		const state = describeTelemetryState(makeView({ decidedBy: "setting-off", noticeShown: true, disabledBy: null }));
		expect(state.toggleDisabled).toBe(false);
		expect(state.disabledReason).toBeNull();
	});

	it.each(["ci", "do-not-track", "aidemd-disabled"] as const)("keeps the %s reason ahead of the notice reason while the notice is unacknowledged", (decidedBy) => {
		const state = describeTelemetryState(makeView({ decidedBy, noticeShown: false, disabledBy: null }));
		expect(state.toggleDisabled).toBe(true);
		expect(state.disabledReason).toContain("Switch disabled");
		expect(state.disabledReason).not.toContain("Read the notice first");
	});

	it("says sending starts tomorrow (UTC) right after the notice was acknowledged, with the switch reading on", () => {
		const state = describeTelemetryState(makeView({ decidedBy: "notice-this-run", enabled: true, disabledBy: null }));
		expect(state).toEqual({ line: "Telemetry: off — starts tomorrow (UTC)", toggle: "on", toggleDisabled: false, disabledReason: null });
	});

	it("reads turned off with an enabled switch reading Off when the user turned it off", () => {
		const state = describeTelemetryState(makeView({ decidedBy: "setting-off", enabled: false, disabledBy: "user" }));
		expect(state).toEqual({ line: "Telemetry: off — turned off", toggle: "off", toggleDisabled: false, disabledReason: null });
	});

	it.each([
		["do-not-track", " by DO_NOT_TRACK"],
		["aidemd-disabled", " by AIDEMD_TELEMETRY_DISABLED"],
	] as const)("names the switch that persisted the off (%s)", (disabledBy, suffix) => {
		const state = describeTelemetryState(makeView({ decidedBy: "setting-off", disabledBy }));
		expect(state.line).toBe(`Telemetry: off — turned off${suffix}`);
		expect(state.toggleDisabled).toBe(false);
	});

	it("covers a non-interactive decision with a usable switch", () => {
		const state = describeTelemetryState(makeView({ decidedBy: "non-interactive", disabledBy: null }));
		expect(state.line).toBe("Telemetry: off — not an interactive session");
		expect(state.toggleDisabled).toBe(false);
	});
});
