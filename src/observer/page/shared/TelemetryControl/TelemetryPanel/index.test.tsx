import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { TelemetryView } from "@/observer/types/index.js";
import TelemetryPanel from "./index.js";

const NOTICE = "AIDEMD sends one usage ping a day. Nothing has been sent yet.";

function makeView(overrides: Partial<TelemetryView> = {}): TelemetryView {
	return { allowed: true, decidedBy: "setting-on", enabled: true, disabledBy: null, noticeShown: true, noticeText: NOTICE, ...overrides };
}

function render(view: TelemetryView, props: { busy?: boolean; error?: string | null } = {}): string {
	return renderToStaticMarkup(
		<TelemetryPanel view={view} busy={props.busy ?? false} error={props.error ?? null} onGotIt={() => undefined} onToggle={() => undefined} onClose={() => undefined} />,
	);
}

describe("TelemetryPanel", () => {
	it("shows the notice verbatim, the state line and a labelled On switch", () => {
		const html = render(makeView());
		expect(html).toContain(NOTICE);
		expect(html).toContain("Telemetry: on");
		expect(html).toContain('role="switch"');
		expect(html).toContain('aria-checked="true"');
		expect(html).toMatch(/role="switch"[^>]*>On</);
		expect(html).toContain('role="dialog" aria-labelledby="tl-title"');
	});

	it("shows Got it only while the notice is unacknowledged", () => {
		expect(render(makeView({ noticeShown: false, allowed: false, decidedBy: "notice-not-shown" }))).toContain("Got it");
		expect(render(makeView({ noticeShown: true }))).not.toContain("Got it");
	});

	it("words the Off switch and unchecks it", () => {
		const html = render(makeView({ allowed: false, decidedBy: "setting-off", enabled: false, disabledBy: "user" }));
		expect(html).toContain('aria-checked="false"');
		expect(html).toMatch(/role="switch"[^>]*>Off</);
		expect(html).not.toMatch(/role="switch"[^>]*disabled/);
	});

	it("disables the switch under CI and says the state reads off because of CI", () => {
		const html = render(makeView({ allowed: false, decidedBy: "ci" }));
		expect(html).toContain("Telemetry: off — CI");
		expect(html).toMatch(/role="switch"[^>]*disabled/);
		expect(html).toContain("Switch disabled: CI is detected");
	});

	it.each([
		["DO_NOT_TRACK", "do-not-track"],
		["AIDEMD_TELEMETRY_DISABLED", "aidemd-disabled"],
	] as const)("disables the switch and names %s", (name, decidedBy) => {
		const html = render(makeView({ allowed: false, decidedBy, enabled: false, disabledBy: decidedBy }));
		expect(html).toMatch(/role="switch"[^>]*disabled/);
		expect(html).toContain(`Switch disabled: ${name} is set for the observer`);
	});

	it("disables Got it and the switch while a write is in flight", () => {
		const html = render(makeView({ noticeShown: false, allowed: false, decidedBy: "notice-not-shown" }), { busy: true });
		expect(html).toMatch(/class="av-btn tl-gotit" disabled/);
		expect(html).toMatch(/role="switch"[^>]*disabled/);
	});

	it("shows the observer's message when the last write failed, and nothing otherwise", () => {
		expect(render(makeView(), { error: "DO_NOT_TRACK is set" })).toContain("DO_NOT_TRACK is set");
		expect(render(makeView())).not.toContain("tl-error");
	});

	it("has a close button with an accessible name", () => {
		expect(render(makeView())).toContain('aria-label="Close telemetry"');
	});
});
