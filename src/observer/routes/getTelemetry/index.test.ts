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
import getTelemetry from "./index.js";

const VIEW: TelemetryView = { allowed: false, decidedBy: "notice-not-shown", enabled: false, disabledBy: null, noticeShown: false, noticeText: "text" };

beforeEach(() => {
	vi.clearAllMocks();
	(buildTelemetryView as ReturnType<typeof vi.fn>).mockResolvedValue(VIEW);
});

describe("getTelemetry route", () => {
	it("answers 200 with the view and calls no consent write", async () => {
		const sent = { status: 0, body: "" };
		const res = {
			writeHead: (status: number) => {
				sent.status = status;
			},
			end: (text: string) => {
				sent.body = text;
			},
		} as unknown as ServerResponse;

		await getTelemetry({ req: {} as IncomingMessage, res, url: new URL("http://127.0.0.1/api/telemetry"), params: {}, ctx: {} as ObserverContext });

		expect(sent.status).toBe(200);
		expect(JSON.parse(sent.body)).toEqual({ data: VIEW });
		expect(recordNoticeShown).not.toHaveBeenCalled();
		expect(turnOn).not.toHaveBeenCalled();
		expect(turnOff).not.toHaveBeenCalled();
	});
});
