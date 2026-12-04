import { describe, it, expect } from "vitest";
import isSwitchSet from "./index.js";

describe("isSwitchSet", () => {
	it.each([
		["1", true],
		[" true ", true],
		["yes", true],
		["", false],
		["   ", false],
		["0", false],
		["false", false],
		["FALSE", false],
		[undefined, false],
	])("reads %j as %s", (value, expected) => {
		expect(isSwitchSet(value)).toBe(expected);
	});
});
