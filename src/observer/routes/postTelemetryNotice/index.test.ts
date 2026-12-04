import { beforeEach, describe, expect, it, vi } from "vitest";
import type { IncomingMessage, ServerResponse } from "node:http";
import type { ObserverContext, TelemetryView } from "../../types/index.js";

vi.mock("@/service/telemetry/consent/recordNoticeShown/index.js", () => ({ default: vi.fn() }));
vi.mock("@/service/telemetry/consent/turnOn/index.js", () => ({ default: vi.fn() }));
vi.mock("@/service/telemetry/consent/turnOff/index.js", () => ({ default: vi.fn() }));
vi.mock("../../shared/buildTelemetryView/index.js", () => ({ default: vi.fn() }));

import recordNoticeShown from "@/service/telemetry/consent/recordNoticeShown/index.js";
import turnOff from "@/service/telemetry/consent/turnOff/index.js";
import turnOn from "@/service/telemetry/consent/turnOn/index.js";
import buildTelemetryView from "../../shared/buildTelemetryView/index.js";
import postTelemetryNotice from "./index.js";

const mockRecord = recordNoticeShown as ReturnType<typeof vi.fn>;
const VIEW: TelemetryView = { allowed: false, decidedBy: "notice-this-run", enabled: true, disabledBy: null, noticeShown: true, noticeText: "text" };

async function call(): Promise<{ status: number; body: Record<string, unknown> }> {
	const sent = { status: 0, body: "" };
	const res = {
		writeHead: (status: number) => {
			sent.status = status;
		},
		end: (text: string) => {
			sent.body = text;
		},
	} as unknown as ServerResponse;
	await postTelemetryNotice({ req: {} as IncomingMessage, res, url: new URL("http://127.0.0.1/api/telemetry/notice"), params: {}, ctx: {} as ObserverContext });
	return { status: sent.status, body: JSON.parse(sent.body) };
}

beforeEach(() => {
	vi.clearAllMocks();
	(buildTelemetryView as ReturnType<typeof vi.fn>).mockResolvedValue(VIEW);
});

describe("postTelemetryNotice route", () => {
	it.each([["recorded"], ["already-shown"]])("answers 200 with the fresh view when the notice is %s", async (outcome) => {
		mockRecord.mockResolvedValue({ outcome });

		expect(await call()).toEqual({ status: 200, body: { data: VIEW } });
		expect(mockRecord).toHaveBeenCalledWith({ interactive: true });
	});

	it("calls only recordNoticeShown, never turnOn or turnOff", async () => {
		mockRecord.mockResolvedValue({ outcome: "recorded" });

		await call();

		expect(turnOn).not.toHaveBeenCalled();
		expect(turnOff).not.toHaveBeenCalled();
	});

	it.each([
		["do-not-track", "DO_NOT_TRACK"],
		["aidemd-disabled", "AIDEMD_TELEMETRY_DISABLED"],
		["ci", "CI"],
	])("answers 409 naming the switch when %s refuses, and builds no fresh view", async (decidedBy, name) => {
		mockRecord.mockResolvedValue({ outcome: "refused", decidedBy });

		expect(await call()).toEqual({
			status: 409,
			body: { error: { message: `Telemetry stays off: ${name} is set for the observer.`, details: decidedBy } },
		});
		expect(buildTelemetryView).not.toHaveBeenCalled();
	});
});
