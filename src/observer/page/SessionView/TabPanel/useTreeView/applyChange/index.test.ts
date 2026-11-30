import { describe, expect, it } from "vitest";
import type { TreeView } from "@/observer/page/types/index.js";
import type { TreeFolding } from "@/observer/page/SessionView/TabPanel/useTreeView/types/index.js";
import applyChange from "./index.js";

function makeView(collapsed: string[]): TreeView {
	return { query: "", onlyOpen: false, onlyMisaligned: false, onlyPlans: false, onlyTodos: false, collapsed: new Set(collapsed) };
}

function makeFolding(collapsed: string[], userFolded: string[]): TreeFolding {
	return { arrived: true, view: makeView(collapsed), seen: new Set(["src/a"]), userFolded: new Set(userFolded) };
}

describe("applyChange", () => {
	it("records a folder the user folds", () => {
		const next = applyChange({ folding: makeFolding(["."], []), view: makeView([".", "src"]) });
		expect(next.userFolded).toEqual(new Set(["src"]));
		expect(next.view.collapsed).toEqual(new Set([".", "src"]));
	});

	it("forgets a folder the user opens again", () => {
		const next = applyChange({ folding: makeFolding(["src"], ["src"]), view: makeView([]) });
		expect(next.userFolded.size).toBe(0);
	});

	it("records every folder Collapse all folds, even ones that started folded", () => {
		const next = applyChange({ folding: makeFolding(["."], ["lib"]), view: makeView([".", "src", "lib"]) });
		expect(next.userFolded).toEqual(new Set(["lib", "src"]));
	});

	it("forgets every folder Expand all opens", () => {
		const next = applyChange({ folding: makeFolding([".", "src"], ["src", "lib"]), view: makeView([]) });
		expect(next.userFolded).toEqual(new Set(["lib"]));
	});

	it("leaves both sets alone for a filter change", () => {
		const folding = makeFolding([".", "src"], ["src"]);
		const next = applyChange({ folding, view: { ...folding.view, query: "a", onlyOpen: true } });
		expect(next.userFolded).toEqual(new Set(["src"]));
		expect(next.seen).toEqual(folding.seen);
		expect(next.view.query).toBe("a");
	});
});
