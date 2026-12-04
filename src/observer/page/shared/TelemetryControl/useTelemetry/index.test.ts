import { Text } from "ink";
import { render } from "ink-testing-library";
import { createElement } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { TelemetryView } from "@/observer/types/index.js";

vi.mock("@/observer/page/api/fetchTelemetry/index.js", () => ({ default: vi.fn() }));
vi.mock("@/observer/page/api/recordTelemetryNotice/index.js", () => ({ default: vi.fn() }));
vi.mock("@/observer/page/api/setTelemetry/index.js", () => ({ default: vi.fn() }));

import fetchTelemetry from "@/observer/page/api/fetchTelemetry/index.js";
import recordTelemetryNotice from "@/observer/page/api/recordTelemetryNotice/index.js";
import setTelemetry from "@/observer/page/api/setTelemetry/index.js";
import useTelemetry from "./index.js";

const fetchMock = vi.mocked(fetchTelemetry);
const noticeMock = vi.mocked(recordTelemetryNotice);
const setMock = vi.mocked(setTelemetry);

function makeView(overrides: Partial<TelemetryView> = {}): TelemetryView {
	return { allowed: false, decidedBy: "notice-not-shown", enabled: false, disabledBy: null, noticeShown: false, noticeText: "the notice", ...overrides };
}

type Hook = ReturnType<typeof useTelemetry>;

function mount(initial: { open: boolean }) {
	const latest: { hook: Hook | null } = { hook: null };
	function Probe(props: { open: boolean }) {
		latest.hook = useTelemetry({ token: "tok", open: props.open });
		return createElement(Text, null, "x");
	}
	const view = render(createElement(Probe, { open: initial.open }));
	return {
		view,
		setOpen: (open: boolean) => view.rerender(createElement(Probe, { open })),
		settle: () => new Promise((resolve) => setTimeout(resolve, 20)),
		get hook(): Hook {
			if (latest.hook === null) throw new Error("hook did not run");
			return latest.hook;
		},
	};
}

beforeEach(() => {
	vi.resetAllMocks();
});

describe("useTelemetry", () => {
	it("reads the view on mount and never records the notice", async () => {
		fetchMock.mockResolvedValue({ ok: true, data: makeView() });
		const probe = mount({ open: false });
		await probe.settle();
		expect(fetchMock).toHaveBeenCalledTimes(1);
		expect(fetchMock).toHaveBeenCalledWith({ token: "tok" });
		expect(probe.hook.view).toEqual(makeView());
		expect(noticeMock).not.toHaveBeenCalled();
		expect(setMock).not.toHaveBeenCalled();
		probe.view.unmount();
	});

	it("reads again each time the panel opens, and still records nothing", async () => {
		fetchMock.mockResolvedValue({ ok: true, data: makeView() });
		const probe = mount({ open: false });
		await probe.settle();
		probe.setOpen(true);
		await probe.settle();
		expect(fetchMock).toHaveBeenCalledTimes(2);
		probe.setOpen(false);
		await probe.settle();
		expect(fetchMock).toHaveBeenCalledTimes(2);
		probe.setOpen(true);
		await probe.settle();
		expect(fetchMock).toHaveBeenCalledTimes(3);
		expect(noticeMock).not.toHaveBeenCalled();
		probe.view.unmount();
	});

	it("records the notice once on gotIt and takes the returned view", async () => {
		fetchMock.mockResolvedValue({ ok: true, data: makeView() });
		noticeMock.mockResolvedValue({ ok: true, data: makeView({ noticeShown: true, decidedBy: "notice-this-run", enabled: true }) });
		const probe = mount({ open: true });
		await probe.settle();
		probe.hook.gotIt();
		await probe.settle();
		expect(noticeMock).toHaveBeenCalledTimes(1);
		expect(noticeMock).toHaveBeenCalledWith({ token: "tok" });
		expect(probe.hook.view?.noticeShown).toBe(true);
		expect(probe.hook.busy).toBe(false);
		expect(probe.hook.error).toBeNull();
		probe.view.unmount();
	});

	it.each(["on", "off"] as const)("sends %s through setTelemetry and takes the returned view", async (value) => {
		fetchMock.mockResolvedValue({ ok: true, data: makeView({ noticeShown: true }) });
		setMock.mockResolvedValue({ ok: true, data: makeView({ noticeShown: true, enabled: value === "on" }) });
		const probe = mount({ open: true });
		await probe.settle();
		probe.hook.toggle(value);
		await probe.settle();
		expect(setMock).toHaveBeenCalledWith({ token: "tok", value });
		expect(probe.hook.view?.enabled).toBe(value === "on");
		probe.view.unmount();
	});

	it("shows the observer's message on a refused write and reads the view again", async () => {
		fetchMock.mockResolvedValue({ ok: true, data: makeView({ noticeShown: true, decidedBy: "do-not-track" }) });
		setMock.mockResolvedValue({ ok: false, status: 409, message: "DO_NOT_TRACK is set", details: "do-not-track" });
		const probe = mount({ open: true });
		await probe.settle();
		probe.hook.toggle("on");
		await probe.settle();
		expect(probe.hook.error).toBe("DO_NOT_TRACK is set");
		expect(fetchMock).toHaveBeenCalledTimes(3);
		expect(probe.hook.busy).toBe(false);
		probe.view.unmount();
	});

	it("keeps the old view and shows the message when a read fails", async () => {
		fetchMock.mockResolvedValueOnce({ ok: true, data: makeView() });
		fetchMock.mockResolvedValueOnce({ ok: false, status: 0, message: "network down" });
		const probe = mount({ open: false });
		await probe.settle();
		probe.setOpen(true);
		await probe.settle();
		expect(probe.hook.view).toEqual(makeView());
		expect(probe.hook.error).toBe("network down");
		probe.view.unmount();
	});
});
