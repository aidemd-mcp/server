import { describe, expect, it } from "vitest";
import buildEpicOptions from "./index.js";

describe("buildEpicOptions", () => {
	it("lists the epic titles in the read's order, then No epic", () => {
		expect(
			buildEpicOptions({
				epicOptions: [
					{ slug: "auth", title: "Authentication" },
					{ slug: "billing", title: "Billing" },
				],
			}),
		).toEqual([
			{ value: "auth", label: "Authentication" },
			{ value: "billing", label: "Billing" },
			{ value: "", label: "No epic" },
		]);
	});

	it("offers No epic alone when the read has no epics", () => {
		expect(buildEpicOptions({ epicOptions: [] })).toEqual([{ value: "", label: "No epic" }]);
	});
});
