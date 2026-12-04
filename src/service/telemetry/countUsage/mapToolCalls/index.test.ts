import { describe, it, expect } from "vitest";
import toolNames from "@/util/toolNames/index.js";
import mapToolCalls from "./index.js";

describe("mapToolCalls", () => {
	it("keeps registered names and sums every other name into unknown", () => {
		const mapped = mapToolCalls({ aide_read: 40, made_up: 2, unknown: 1 });
		expect(mapped.aide_read).toBe(40);
		expect(mapped.unknown).toBe(3);
		expect(mapped).not.toHaveProperty("made_up");
	});

	it("has every registered name plus unknown present at zero for an empty tally", () => {
		const mapped = mapToolCalls({});
		expect(Object.keys(mapped).sort()).toEqual([...toolNames, "unknown"].sort());
		expect(Object.values(mapped).every((n) => n === 0)).toBe(true);
	});
});
