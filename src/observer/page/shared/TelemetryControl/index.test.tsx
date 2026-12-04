import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { TelemetryView } from "@/observer/types/index.js";

vi.mock("react", async (importOriginal) => {
	const actual = await importOriginal<typeof import("react")>();
	return { ...actual, useState: vi.fn(actual.useState) };
});
vi.mock("@/observer/page/shared/useNarrow/index.js", () => ({ default: vi.fn(() => false) }));
vi.mock("./useTelemetry/index.js", () => ({ default: vi.fn() }));

import { useState } from "react";
import useNarrow from "@/observer/page/shared/useNarrow/index.js";
import TelemetryControl from "./index.js";
import useTelemetry from "./useTelemetry/index.js";

function makeView(overrides: Partial<TelemetryView> = {}): TelemetryView {
	return { allowed: true, decidedBy: "setting-on", enabled: true, disabledBy: null, noticeShown: true, noticeText: "the notice", ...overrides };
}

function state(view: TelemetryView | null, error: string | null = null) {
	vi.mocked(useTelemetry).mockReturnValue({ view, busy: false, error, gotIt: () => undefined, toggle: () => undefined });
}

/** Renders the control with its panel open or closed (the open flag is `useState`'s first call). */
function render(open: boolean): string {
	vi.mocked(useState).mockImplementationOnce(() => [open, () => undefined] as never);
	return renderToStaticMarkup(<TelemetryControl token="tok" />);
}

afterEach(() => {
	vi.mocked(useState).mockReset();
	vi.mocked(useNarrow).mockReturnValue(false);
});

describe("TelemetryControl", () => {
	it("draws a labelled Telemetry button with its panel closed", () => {
		state(makeView());
		const html = render(false);
		expect(html).toContain('<button type="button" class="av-btn" aria-expanded="false" aria-haspopup="dialog">');
		expect(html).toContain("Telemetry");
		expect(html).not.toContain("av-tl-pop");
		expect(html).not.toContain("av-tl-dot");
	});

	it("shows the marker and the accessible name only while the notice is unacknowledged", () => {
		state(makeView({ noticeShown: false, allowed: false, decidedBy: "notice-not-shown" }));
		const html = render(false);
		expect(html).toContain('aria-label="Telemetry notice not acknowledged"');
		expect(html).toContain('class="av-tl-dot" aria-hidden="true"');

		state(makeView({ noticeShown: true }));
		const acknowledged = render(false);
		expect(acknowledged).not.toContain("not acknowledged");
		expect(acknowledged).not.toContain("av-tl-dot");
	});

	it("asks the observer for the state with the link's token, and records nothing on render", () => {
		state(makeView());
		render(true);
		expect(useTelemetry).toHaveBeenCalledWith({ token: "tok", open: true });
		const result = vi.mocked(useTelemetry).mock.results[0]!.value as ReturnType<typeof useTelemetry>;
		expect(result.view).not.toBeNull();
	});

	it("opens the panel as an overlay under the header holding the notice, state and switch", () => {
		state(makeView({ noticeShown: false, allowed: false, decidedBy: "notice-not-shown" }));
		const html = render(true);
		expect(html).toContain('aria-expanded="true"');
		expect(html).toContain('<div class="av-tl-pop">');
		expect(html).toContain("the notice");
		expect(html).toContain("Got it");
		expect(html).toContain("Telemetry: off — notice not acknowledged yet");
		expect(html).toContain('role="switch"');
	});

	it("opens the panel as a sheet on a phone", () => {
		state(makeView());
		vi.mocked(useNarrow).mockReturnValue(true);
		expect(render(true)).toContain('<div class="av-tl-pop sheet">');
	});

	it("says the state is being read, then the observer's message if it cannot be read", () => {
		state(null);
		expect(render(true)).toContain("Reading the telemetry state…");
		state(null, "network down");
		const html = render(true);
		expect(html).toContain("network down");
		expect(html).not.toContain('role="switch"');
	});
});
