import { afterEach, describe, expect, it, vi } from "vitest";
import protocol from "@/service/observer/event/shared/protocol/index.js";
import setTelemetry from "./index.js";

afterEach(() => {
	vi.unstubAllGlobals();
});

const view = {
	allowed: true,
	decidedBy: "allowed",
	enabled: true,
	disabledBy: null,
	noticeShown: true,
	noticeText: "notice",
};

describe("setTelemetry", () => {
	it("sends POST to /api/telemetry/setting/off with the token and returns the view", async () => {
		const fetchMock = vi.fn(() => Promise.resolve(new Response(JSON.stringify({ data: view }), { status: 200 })));
		vi.stubGlobal("fetch", fetchMock);

		const result = await setTelemetry({ token: "tok", value: "off" });

		expect(fetchMock).toHaveBeenCalledWith("/api/telemetry/setting/off", { method: "POST", headers: { [protocol.tokenHeader]: "tok" } });
		expect(result).toEqual({ ok: true, data: view });
	});

	it("returns a 409 envelope with its message and details", async () => {
		const body = { error: { message: "Telemetry is forced off.", details: "ci" } };
		vi.stubGlobal("fetch", vi.fn(() => Promise.resolve(new Response(JSON.stringify(body), { status: 409 }))));

		const result = await setTelemetry({ token: "tok", value: "off" });

		expect(result).toEqual({ ok: false, status: 409, message: "Telemetry is forced off.", details: "ci" });
	});

	it("reports a network error as status 0", async () => {
		vi.stubGlobal("fetch", vi.fn(() => Promise.reject(new TypeError("offline"))));

		const result = await setTelemetry({ token: "tok", value: "off" });

		expect(result).toEqual({ ok: false, status: 0, message: "The observer could not be reached." });
	});
});
