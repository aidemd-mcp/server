import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/service/telemetry/consent/persistOffSwitch/index.js", () => ({ default: vi.fn() }));
vi.mock("@/service/telemetry/consent/readSetting/index.js", () => ({ default: vi.fn() }));
vi.mock("@/service/telemetry/sendPing/index.js", () => ({ default: vi.fn() }));
vi.mock("@/service/telemetry/recordToolCall/prune/index.js", () => ({ default: vi.fn() }));
vi.mock("@/service/observer/composePing/index.js", () => ({ default: vi.fn() }));

import composePing from "@/service/observer/composePing/index.js";
import persistOffSwitch from "@/service/telemetry/consent/persistOffSwitch/index.js";
import readSetting from "@/service/telemetry/consent/readSetting/index.js";
import prune from "@/service/telemetry/recordToolCall/prune/index.js";
import sendPing from "@/service/telemetry/sendPing/index.js";
import runUsagePass from "./index.js";

const mockPersist = persistOffSwitch as ReturnType<typeof vi.fn>;
const mockRead = readSetting as ReturnType<typeof vi.fn>;
const mockSend = sendPing as ReturnType<typeof vi.fn>;
const mockPrune = prune as ReturnType<typeof vi.fn>;
const NOW = new Date("2026-12-04T10:00:00.000Z");

beforeEach(() => {
	vi.clearAllMocks();
	mockPersist.mockResolvedValue(undefined);
	mockSend.mockResolvedValue({ days: [], stoppedBy: null });
	mockRead.mockResolvedValue({ lastHandledDay: "2026-12-02" });
	mockPrune.mockResolvedValue(undefined);
});

describe("runUsagePass", () => {
	it("runs persist, send, read the setting, then prune, in that order", async () => {
		const order: string[] = [];
		mockPersist.mockImplementation(async () => void order.push("persist"));
		mockSend.mockImplementation(async () => {
			order.push("send");
			return { days: [], stoppedBy: null };
		});
		mockRead.mockImplementation(async () => {
			order.push("read");
			return { lastHandledDay: "2026-12-02" };
		});
		mockPrune.mockImplementation(async () => void order.push("prune"));
		await runUsagePass({ now: NOW });
		expect(order).toEqual(["persist", "send", "read", "prune"]);
	});

	it("sends interactively with the real composePing for the UTC day", async () => {
		await runUsagePass({ now: NOW });
		expect(mockSend).toHaveBeenCalledWith({ today: "2026-12-04", interactive: true, compose: composePing });
	});

	it("prunes with the re-read lastHandledDay", async () => {
		await runUsagePass({ now: NOW });
		expect(mockPrune).toHaveBeenCalledWith({ today: "2026-12-04", lastHandledDay: "2026-12-02" });
	});

	it("resolves, writes nothing to the console and skips prune when sendPing throws", async () => {
		const out = vi.spyOn(process.stdout, "write");
		const err = vi.spyOn(process.stderr, "write");
		mockSend.mockRejectedValue(new Error("boom"));
		await expect(runUsagePass({ now: NOW })).resolves.toBeUndefined();
		expect(mockPrune).not.toHaveBeenCalled();
		expect(out).not.toHaveBeenCalled();
		expect(err).not.toHaveBeenCalled();
		out.mockRestore();
		err.mockRestore();
	});

	it("resolves when persistOffSwitch throws", async () => {
		mockPersist.mockRejectedValue(new Error("boom"));
		await expect(runUsagePass({ now: NOW })).resolves.toBeUndefined();
	});
});
