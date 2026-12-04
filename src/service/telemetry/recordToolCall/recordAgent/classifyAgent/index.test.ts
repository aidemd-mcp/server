import { describe, it, expect } from "vitest";
import classifyAgent from "./index.js";

describe("classifyAgent", () => {
	it.each([
		["claude-code", "claude-code"],
		["Claude-Code", "claude-code"],
		["cursor-vscode", "cursor"],
		["Cursor", "cursor"],
		["vscode", "other"],
		["", "other"],
		[undefined, "other"],
	] as const)("classifies %j as %s", (clientName, expected) => {
		expect(classifyAgent(clientName)).toBe(expected);
	});
});
