import { describe, expect, it } from "vitest";
import type { ModuleRow } from "@/observer/page/types/index.js";
import pickApproval from "./index.js";

function makeModule(overrides: Partial<ModuleRow> = {}): ModuleRow {
	return {
		folder: "src/a",
		label: "src/a",
		description: null,
		alignment: null,
		intentFile: "src/a/.aide",
		brief: null,
		plan: null,
		todo: null,
		research: null,
		malformed: [],
		...overrides,
	};
}

describe("pickApproval", () => {
	it.each(["proposed", "unreadable"] as const)("keeps a %s approval", (approval) => {
		expect(pickApproval({ module: makeModule({ approval }) })).toBe(approval);
	});

	it("gives an approved spec no mark", () => {
		expect(pickApproval({ module: makeModule({ approval: "approved" }) })).toBeNull();
	});

	it("gives a module with no intent spec no mark", () => {
		expect(pickApproval({ module: makeModule({ intentFile: null }) })).toBeNull();
	});
});
