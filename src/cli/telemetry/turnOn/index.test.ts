import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("@/service/telemetry/consent/turnOn/index.js", () => ({ default: vi.fn() }));

import consentTurnOn from "@/service/telemetry/consent/turnOn/index.js";
import turnOn from "./index.js";

const mockConsentTurnOn = consentTurnOn as ReturnType<typeof vi.fn>;

beforeEach(() => {
	vi.clearAllMocks();
});

describe("turnOn", () => {
	it.each(["turned-on", "already-on"])("writes one confirmation line and returns 0 on %s", async (outcome) => {
		mockConsentTurnOn.mockResolvedValue({ outcome });
		const lines: string[] = [];

		const code = await turnOn({ interactive: true, write: (line) => lines.push(line) });

		expect(code).toBe(0);
		expect(lines).toEqual(["Telemetry is on."]);
		expect(mockConsentTurnOn).toHaveBeenCalledWith({ interactive: true });
	});

	it.each([
		["do-not-track", "DO_NOT_TRACK is set"],
		["aidemd-disabled", "AIDEMD_TELEMETRY_DISABLED is set"],
		["ci", "CI detected"],
		["non-interactive", "not an interactive terminal"],
	])("a refusal under %s names the switch and returns 1", async (decidedBy, label) => {
		mockConsentTurnOn.mockResolvedValue({ outcome: "refused", decidedBy });
		const lines: string[] = [];

		const code = await turnOn({ interactive: false, write: (line) => lines.push(line) });

		expect(code).toBe(1);
		expect(lines).toEqual([`Telemetry stays off: ${label}.`]);
	});
});
