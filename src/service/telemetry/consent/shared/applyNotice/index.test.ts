import { describe, it, expect } from "vitest";
import applyNotice from "./index.js";
import type { TelemetrySetting } from "@/service/telemetry/types/index.js";

const fresh: TelemetrySetting = {
	version: 1,
	noticeShownAt: null,
	enabled: false,
	enabledSince: null,
	disabledBy: null,
	installId: null,
	lastHandledDay: null,
};
const now = new Date("2026-12-04T12:00:00.000Z");

describe("applyNotice", () => {
	it("stamps the notice, draws an id and enables from today when no off is persisted", () => {
		const result = applyNotice({ current: fresh, now, today: "2026-12-04" });

		expect(result.noticeShownAt).toBe(now.toISOString());
		expect(result.installId).toMatch(/^[0-9a-f-]{36}$/);
		expect(result.enabled).toBe(true);
		expect(result.enabledSince).toBe("2026-12-04");
	});

	it("leaves a persisted off in place", () => {
		const result = applyNotice({ current: { ...fresh, disabledBy: "do-not-track" }, now, today: "2026-12-04" });

		expect(result.enabled).toBe(false);
		expect(result.disabledBy).toBe("do-not-track");
		expect(result.enabledSince).toBeNull();
		expect(result.noticeShownAt).toBe(now.toISOString());
	});

	it("keeps an existing install id", () => {
		const id = "8b0c5f0e-3c1e-4a57-9b1d-2f1f6e0a4c3d";

		expect(applyNotice({ current: { ...fresh, installId: id }, now, today: "2026-12-04" }).installId).toBe(id);
	});
});
