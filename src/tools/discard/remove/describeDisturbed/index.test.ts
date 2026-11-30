import { describe, it, expect } from "vitest";
import type { Work } from "../../types/index.js";
import describeDisturbed from "./index.js";

const work: Work = {
	abs: "plans/.mod.aide-discard-ab12cd34",
	folderAbs: "plans/.mod.aide-discard-ab12cd34/folder",
	heldAbs: "plans/.mod.aide-discard-ab12cd34/held",
	copiesAbs: "plans/.mod.aide-discard-ab12cd34/copies",
	identities: { abs: null, folder: null, held: null, copies: null },
};

describe("describeDisturbed", () => {
	it("is the difference a step stops on, naming the work folder", () => {
		expect(describeDisturbed({ work, advice: false })).toBe(
			"The working folder plans/.mod.aide-discard-ab12cd34 was changed by something else during this call.",
		);
	});

	it("with advice is the sentence a report carries", () => {
		expect(describeDisturbed({ work, advice: true })).toBe(
			"The working folder plans/.mod.aide-discard-ab12cd34 was changed by something else during this call, so nothing more was done in it. Look inside it, and where its folders lead, before removing it.",
		);
	});
});
