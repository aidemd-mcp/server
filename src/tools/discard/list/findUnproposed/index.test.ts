import { describe, it, expect } from "vitest";
import type { SpecFile } from "@/util/specFolder/types/index.js";
import findUnproposed from "./index.js";

function makeSpec(rel: string, approval: SpecFile["approval"]): SpecFile {
	return { rel, bytes: Buffer.from(""), content: "", approval };
}

describe("findUnproposed", () => {
	it.each([
		["approved", "approved"],
		["none", "no-approval"],
		["unreadable", "approval-unreadable"],
	] as const)("names a spec whose approval is %s as %s", (approval, why) => {
		expect(findUnproposed({ specs: [makeSpec("a/.aide", approval)] })).toEqual([{ path: "a/.aide", why }]);
	});

	it("names nothing for a proposed spec", () => {
		expect(findUnproposed({ specs: [makeSpec(".aide", "proposed")] })).toEqual([]);
	});

	it("names nothing for no specs", () => {
		expect(findUnproposed({ specs: [] })).toEqual([]);
	});

	it("names every spec that is not proposed, in the order given", () => {
		const specs = [
			makeSpec(".aide", "proposed"),
			makeSpec("a/.aide", "approved"),
			makeSpec("b/intent.aide", "proposed"),
			makeSpec("c/.aide", "unreadable"),
			makeSpec("d/.aide", "none"),
		];
		expect(findUnproposed({ specs })).toEqual([
			{ path: "a/.aide", why: "approved" },
			{ path: "c/.aide", why: "approval-unreadable" },
			{ path: "d/.aide", why: "no-approval" },
		]);
	});
});
