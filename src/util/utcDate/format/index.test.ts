import { describe, it, expect, afterEach } from "vitest";
import format from "./index.js";

const originalZone = process.env.TZ;

afterEach(() => {
	if (originalZone === undefined) delete process.env.TZ;
	else process.env.TZ = originalZone;
});

describe("format", () => {
	it.each([
		["2026-12-02T23:59:59.999Z", "2026-12-02"],
		["2026-12-03T00:00:00.000Z", "2026-12-03"],
		["2026-12-31T23:59:59.999Z", "2026-12-31"],
		["2027-01-01T00:00:00.000Z", "2027-01-01"],
		["2028-02-29T12:00:00.000Z", "2028-02-29"],
	])("formats %s as %s", (instant, expected) => {
		expect(format({ at: new Date(instant) })).toBe(expected);
	});

	it.each(["Pacific/Kiritimati", "Pacific/Pago_Pago", "America/New_York", "Asia/Kolkata"])(
		"reads the UTC date, not the local one, when the process zone is %s",
		(zone) => {
			process.env.TZ = zone;

			expect(format({ at: new Date("2026-12-02T23:59:59.999Z") })).toBe("2026-12-02");
			expect(format({ at: new Date("2026-12-03T00:00:00.000Z") })).toBe("2026-12-03");
		},
	);
});
