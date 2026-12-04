import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("@/service/telemetry/consent/resetId/index.js", () => ({ default: vi.fn() }));
vi.mock("@/service/telemetry/consent/turnOn/index.js", () => ({ default: vi.fn() }));
vi.mock("@/service/telemetry/consent/turnOff/index.js", () => ({ default: vi.fn() }));

import consentResetId from "@/service/telemetry/consent/resetId/index.js";
import consentTurnOn from "@/service/telemetry/consent/turnOn/index.js";
import consentTurnOff from "@/service/telemetry/consent/turnOff/index.js";
import resetId from "./index.js";

beforeEach(() => {
	vi.clearAllMocks();
});

describe("resetId", () => {
	it("resets the id, writes exactly one line and returns 0, never touching on or off", async () => {
		const lines: string[] = [];

		const code = await resetId({ write: (line) => lines.push(line) });

		expect(code).toBe(0);
		expect(lines).toEqual(["Install id reset: later pings cannot be linked to earlier ones."]);
		expect(consentResetId).toHaveBeenCalledTimes(1);
		expect(consentTurnOn).not.toHaveBeenCalled();
		expect(consentTurnOff).not.toHaveBeenCalled();
	});
});
