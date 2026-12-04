import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("@/service/telemetry/consent/decide/index.js", () => ({ default: vi.fn() }));
vi.mock("@/service/telemetry/consent/readSetting/index.js", () => ({ default: vi.fn() }));
vi.mock("@/service/telemetry/consent/recordNoticeShown/index.js", () => ({ default: vi.fn() }));

import decide from "@/service/telemetry/consent/decide/index.js";
import readSetting from "@/service/telemetry/consent/readSetting/index.js";
import recordNoticeShown from "@/service/telemetry/consent/recordNoticeShown/index.js";
import noticeText from "@/service/telemetry/consent/noticeText/index.js";
import showTelemetryNotice from "./index.js";

const mockDecide = decide as ReturnType<typeof vi.fn>;
const mockReadSetting = readSetting as ReturnType<typeof vi.fn>;
const mockRecord = recordNoticeShown as ReturnType<typeof vi.fn>;

const setting = (noticeShownAt: string | null) => ({ noticeShownAt });

beforeEach(() => {
	vi.clearAllMocks();
	mockDecide.mockResolvedValue({ allowed: false, decidedBy: "notice-not-shown" });
	mockReadSetting.mockResolvedValue(setting(null));
	mockRecord.mockResolvedValue({ outcome: "recorded" });
});

describe("showTelemetryNotice", () => {
	it("prints a blank line then the notice text exactly, and records it, on an interactive run with no notice yet", async () => {
		const lines: string[] = [];
		await showTelemetryNotice({ write: (l) => lines.push(l), interactive: true });
		expect(lines).toEqual(["", noticeText]);
		expect(mockDecide).toHaveBeenCalledWith({ interactive: true });
		expect(mockRecord).toHaveBeenCalledWith({ interactive: true });
	});

	it.each(["do-not-track", "aidemd-disabled", "ci", "non-interactive"])(
		"prints nothing and records nothing when decided by %s",
		async (decidedBy) => {
			mockDecide.mockResolvedValue({ allowed: false, decidedBy });
			const write = vi.fn();
			await showTelemetryNotice({ write, interactive: false });
			expect(write).not.toHaveBeenCalled();
			expect(mockRecord).not.toHaveBeenCalled();
		},
	);

	it("prints nothing and records nothing when the notice was already shown", async () => {
		mockDecide.mockResolvedValue({ allowed: true, decidedBy: "setting-on" });
		mockReadSetting.mockResolvedValue(setting("2026-12-01T10:02:11.000Z"));
		const write = vi.fn();
		await showTelemetryNotice({ write, interactive: true });
		expect(write).not.toHaveBeenCalled();
		expect(mockRecord).not.toHaveBeenCalled();
	});

	it("records only after the text is written", async () => {
		const order: string[] = [];
		mockRecord.mockImplementation(async () => {
			order.push("record");
			return { outcome: "recorded" };
		});
		await showTelemetryNotice({ write: () => order.push("write"), interactive: true });
		expect(order).toEqual(["write", "write", "record"]);
	});

	it("swallows a rejected consent write and still resolves", async () => {
		mockRecord.mockRejectedValue(new Error("disk full"));
		await expect(showTelemetryNotice({ write: () => {}, interactive: true })).resolves.toBeUndefined();
	});

	it("swallows a rejected consent read and still resolves", async () => {
		mockReadSetting.mockRejectedValue(new Error("unreadable"));
		await expect(showTelemetryNotice({ write: () => {}, interactive: true })).resolves.toBeUndefined();
	});
});
