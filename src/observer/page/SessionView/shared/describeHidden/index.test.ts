import { describe, expect, it } from "vitest";
import describeHidden from "./index.js";

describe("describeHidden", () => {
	it("words one row in the singular", () => {
		expect(describeHidden({ count: 1 })).toBe("1 row hidden");
	});

	it("words any other count in the plural", () => {
		expect(describeHidden({ count: 2 })).toBe("2 rows hidden");
		expect(describeHidden({ count: 40 })).toBe("40 rows hidden");
	});
});
