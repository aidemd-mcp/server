import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("@/service/telemetry/consent/turnOff/index.js", () => ({ default: vi.fn() }));
vi.mock("@/service/telemetry/consent/turnOn/index.js", () => ({ default: vi.fn() }));

import consentTurnOff from "@/service/telemetry/consent/turnOff/index.js";
import consentTurnOn from "@/service/telemetry/consent/turnOn/index.js";
import turnOff from "./index.js";

beforeEach(() => {
	vi.clearAllMocks();
});

describe("turnOff", () => {
	it("turns off, writes exactly one line and returns 0, never touching turnOn", async () => {
		const lines: string[] = [];

		const code = await turnOff({ write: (line) => lines.push(line) });

		expect(code).toBe(0);
		expect(lines).toEqual(["Telemetry is off."]);
		expect(consentTurnOff).toHaveBeenCalledTimes(1);
		expect(consentTurnOn).not.toHaveBeenCalled();
	});
});
