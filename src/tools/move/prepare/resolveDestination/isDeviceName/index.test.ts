import { describe, expect, it } from "vitest";
import isDeviceName from "./index.js";

describe("isDeviceName", () => {
	it.each([
		"CON",
		"con",
		"Con",
		"PRN",
		"prn",
		"AUX",
		"aux",
		"NUL",
		"nul",
		"CONIN$",
		"conin$",
		"CONOUT$",
		"conout$",
		"COM0",
		"com0",
		"COM1",
		"com9",
		"LPT0",
		"lpt1",
		"LPT9",
		"COM¹",
		"COM²",
		"COM³",
		"LPT¹",
		"lpt²",
		"LPT³.x",
		"con.txt",
		"nul.tar.gz",
		"con.",
		"con ",
		"con .txt",
	])("is a device name: %s", (name) => {
		expect(isDeviceName(name)).toBe(true);
	});

	it.each(["console", "com", "com10", "lpt12", "conin", "nul-x", "x.con", "auxiliary", "comA", "", "src", "a con"])(
		"is not a device name: %j",
		(name) => {
			expect(isDeviceName(name)).toBe(false);
		},
	);
});
