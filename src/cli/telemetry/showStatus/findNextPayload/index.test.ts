import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("@/service/observer/composePing/index.js", () => ({ default: vi.fn() }));

import composePing from "@/service/observer/composePing/index.js";
import findNextPayload from "./index.js";
import type { TelemetrySetting } from "@/service/telemetry/types/index.js";

const mockComposePing = composePing as ReturnType<typeof vi.fn>;

function makeSetting(overrides: Partial<TelemetrySetting> = {}): TelemetrySetting {
	return {
		version: 1,
		noticeShownAt: "2026-12-01T10:00:00.000Z",
		enabled: true,
		enabledSince: "2026-12-01",
		disabledBy: null,
		installId: "id-1",
		lastHandledDay: null,
		...overrides,
	};
}

function makePayload(day: string, sessions: number) {
	return { day, sessions, toolCalls: { aide_read: 0, unknown: 0 } };
}

beforeEach(() => {
	vi.clearAllMocks();
});

describe("findNextPayload", () => {
	it("returns the first due day when it is not empty", async () => {
		mockComposePing.mockImplementation(async ({ day }: { day: string }) => makePayload(day, 2));

		const next = await findNextPayload({ today: "2026-12-05", setting: makeSetting() });

		expect(next?.day).toBe("2026-12-02");
		expect(mockComposePing).toHaveBeenCalledTimes(1);
	});

	it("skips an empty first day and shows the second", async () => {
		mockComposePing.mockImplementation(async ({ day }: { day: string }) => makePayload(day, day === "2026-12-02" ? 0 : 3));

		const next = await findNextPayload({ today: "2026-12-04", setting: makeSetting() });

		expect(next?.day).toBe("2026-12-03");
		expect(mockComposePing).toHaveBeenCalledTimes(2);
	});

	it("returns null when no due day exists", async () => {
		const next = await findNextPayload({ today: "2026-12-01", setting: makeSetting() });

		expect(next).toBeNull();
		expect(mockComposePing).not.toHaveBeenCalled();
	});

	it("returns null when every due day is empty", async () => {
		mockComposePing.mockImplementation(async ({ day }: { day: string }) => makePayload(day, 0));

		expect(await findNextPayload({ today: "2026-12-04", setting: makeSetting() })).toBeNull();
	});

	it("passes the setting's install id, null included", async () => {
		mockComposePing.mockImplementation(async ({ day, installId }: { day: string; installId: string | null }) => ({
			...makePayload(day, 1),
			installId,
		}));

		const next = await findNextPayload({ today: "2026-12-03", setting: makeSetting({ installId: null }) });

		expect(mockComposePing).toHaveBeenCalledWith({ day: "2026-12-02", installId: null });
		expect(next?.payload.installId).toBeNull();
	});
});
