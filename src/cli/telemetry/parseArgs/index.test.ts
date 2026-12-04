import { describe, it, expect } from "vitest";
import parseArgs from "./index.js";

describe("parseArgs", () => {
	it("reads no words as status", () => {
		expect(parseArgs([])).toEqual({ kind: "status" });
	});

	it.each(["on", "off", "status", "reset"] as const)("reads %s as that subcommand", (word) => {
		expect(parseArgs([word])).toEqual({ kind: word });
	});

	it.each([[["on", "off"]], [["--json"]], [["start"]], [["status", "extra"]]])("reads %j as usage", (args) => {
		expect(parseArgs(args)).toEqual({ kind: "usage" });
	});
});
