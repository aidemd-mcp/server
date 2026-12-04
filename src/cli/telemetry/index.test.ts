import { describe, it, expect, vi, beforeEach } from "vitest";

const calls: string[] = [];

vi.mock("@/service/telemetry/consent/persistOffSwitch/index.js", () => ({
	default: vi.fn(async () => {
		calls.push("persistOffSwitch");
	}),
}));
vi.mock("./turnOn/index.js", () => ({
	default: vi.fn(async () => {
		calls.push("on");
		return 0;
	}),
}));
vi.mock("./turnOff/index.js", () => ({
	default: vi.fn(async () => {
		calls.push("off");
		return 0;
	}),
}));
vi.mock("./resetId/index.js", () => ({
	default: vi.fn(async () => {
		calls.push("reset");
		return 0;
	}),
}));
vi.mock("./showStatus/index.js", () => ({
	default: vi.fn(async () => {
		calls.push("status");
		return 0;
	}),
}));
vi.mock("@modelcontextprotocol/sdk/server/mcp.js", () => {
	throw new Error("telemetry must not import the MCP SDK");
});
vi.mock("@/tools/index.js", () => {
	throw new Error("telemetry must not import a tool");
});

import runTelemetry from "./index.js";
import turnOn from "./turnOn/index.js";
import showStatus from "./showStatus/index.js";

beforeEach(() => {
	calls.length = 0;
	vi.clearAllMocks();
});

describe("runTelemetry", () => {
	it.each([
		[["on"], "on"],
		[["off"], "off"],
		[["reset"], "reset"],
		[["status"], "status"],
		[[], "status"],
	])("runs persistOffSwitch before dispatching %j to %s", async (args, expected) => {
		const code = await runTelemetry({ args, write: () => {} });

		expect(code).toBe(0);
		expect(calls).toEqual(["persistOffSwitch", expected]);
	});

	it.each([[["start"]], [["on", "off"]], [["--json"]]])("prints usage and returns 1 for %j, after persistOffSwitch", async (args) => {
		const lines: string[] = [];

		const code = await runTelemetry({ args, write: (line) => lines.push(line) });

		expect(code).toBe(1);
		expect(lines).toEqual(["Usage: aidemd-mcp telemetry [on|off|status|reset]"]);
		expect(calls).toEqual(["persistOffSwitch"]);
	});

	it("passes interactive and write to on, and interactive, write and now to status", async () => {
		const write = () => {};
		const now = new Date("2026-12-04T10:00:00Z");

		await runTelemetry({ args: ["on"], write, interactive: true, now });
		await runTelemetry({ args: ["status"], write, interactive: false, now });

		expect(turnOn).toHaveBeenCalledWith({ interactive: true, write });
		expect(showStatus).toHaveBeenCalledWith({ interactive: false, write, now });
	});

	it("returns the subcommand's exit code", async () => {
		(turnOn as ReturnType<typeof vi.fn>).mockResolvedValueOnce(1);

		expect(await runTelemetry({ args: ["on"], write: () => {} })).toBe(1);
	});
});
