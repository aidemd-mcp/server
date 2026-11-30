import { describe, it, expect } from "vitest";
import listFields from "./index.js";
import { APPROVAL_FIELD, GOVERNED_FIELDS } from "../fields/index.js";

describe("listFields", () => {
	it("returns the alignment entry then the approval entry for an intent spec", () => {
		const entries = listFields({ kind: "intent-spec" });

		expect(entries.map((entry) => entry.field)).toEqual([
			"alignment",
			"approval",
		]);
		expect(entries[0]!.values).toEqual(GOVERNED_FIELDS["intent-spec"].values);
		expect(entries[1]!.values).toEqual(APPROVAL_FIELD.values);
		expect(entries[1]!.initial).toBe("proposed");
	});

	it.each(["plan", "todo", "brief"] as const)(
		"returns the one status entry for a %s",
		(kind) => {
			const entries = listFields({ kind });

			expect(entries).toHaveLength(1);
			expect(entries[0]!.field).toBe("status");
			expect(entries[0]!.values).toEqual(GOVERNED_FIELDS[kind].values);
			expect(entries[0]!.initial).toBe("proposed");
		},
	);
});
