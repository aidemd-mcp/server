import { describe, expect, it } from "vitest";
import type { ModuleRow, TreePanelModel } from "@/observer/page/types/index.js";
import buildTreeModel from "@/observer/page/SessionView/buildTreeModel/index.js";
import type { TreeFolding } from "@/observer/page/SessionView/TabPanel/useTreeView/types/index.js";
import applyChange from "@/observer/page/SessionView/TabPanel/useTreeView/applyChange/index.js";
import startFolding from "@/observer/page/SessionView/TabPanel/useTreeView/startFolding/index.js";
import openArrivals from "./index.js";

const BASE = [".", "src", "src/a", "src/a/x", "src/b", "src/b/y", "lib", "lib/z"];

/** A tree over the base folders with the given folders proposed or approved. */
function makeTree({ proposed = [], approved = [] }: { proposed?: string[]; approved?: string[] } = {}): TreePanelModel {
	const modules: ModuleRow[] = BASE.map((folder) => ({
		folder,
		label: folder,
		description: null,
		alignment: "aligned",
		intentFile: `${folder}/.aide`,
		brief: null,
		plan: null,
		todo: null,
		research: null,
		malformed: [],
		approval: proposed.includes(folder) ? "proposed" : approved.includes(folder) ? "approved" : undefined,
	}));
	return buildTreeModel({ modules, current: null, currentLabel: null });
}

const EMPTY = { kind: "tree", entries: [], counts: { modules: 0, misaligned: 0, openWork: 0 }, initialCollapsed: [] } as TreePanelModel;

/** The folding of a page that opened on `tree`. */
function start(tree: TreePanelModel): TreeFolding {
	return openArrivals({ folding: startFolding({ tree }), tree });
}

/** The folding after the user leaves exactly `collapsed` folded. */
function fold(folding: TreeFolding, collapsed: string[]): TreeFolding {
	return applyChange({ folding, view: { ...folding.view, collapsed: new Set(collapsed) } });
}

const folded = (folding: TreeFolding) => [...folding.view.collapsed].sort();

describe("openArrivals", () => {
	it("opens the ancestors of a proposal that arrives while the page is open, and no sibling", () => {
		const first = start(makeTree());
		expect(folded(first)).toEqual([".", "lib", "src", "src/a", "src/b"]);
		const next = openArrivals({ folding: first, tree: makeTree({ proposed: ["src/a/x"] }) });
		expect(folded(next)).toEqual(["lib", "src/b"]);
		expect(next.seen).toEqual(new Set(["src/a/x"]));
	});

	it("returns the same object for the same proposal in the next push", () => {
		const tree = makeTree({ proposed: ["src/a/x"] });
		const opened = openArrivals({ folding: start(makeTree()), tree });
		expect(openArrivals({ folding: opened, tree })).toBe(opened);
	});

	it("returns the same object for a tree with no entries", () => {
		const folding = start(makeTree());
		expect(openArrivals({ folding, tree: EMPTY })).toBe(folding);
		expect(openArrivals({ folding, tree: { kind: "unavailable" } })).toBe(folding);
	});

	it("keeps an ancestor the user folded after the proposal opened it folded through later pushes", () => {
		const tree = makeTree({ proposed: ["src/a/x"] });
		const opened = openArrivals({ folding: start(makeTree()), tree });
		const userFolded = fold(opened, [...opened.view.collapsed, "src/a"]);
		const later = openArrivals({ folding: userFolded, tree });
		expect(later).toBe(userFolded);
		expect(folded(later)).toContain("src/a");
	});

	it("opens only a second proposal's own ancestors", () => {
		const one = openArrivals({ folding: start(makeTree()), tree: makeTree({ proposed: ["src/a/x"] }) });
		const two = openArrivals({ folding: one, tree: makeTree({ proposed: ["src/a/x", "lib/z"] }) });
		expect(folded(two)).toEqual(["src/b"]);
	});

	it("keeps a folder the user folded closed under a second proposal, opening its other ancestors", () => {
		const one = openArrivals({ folding: start(makeTree()), tree: makeTree({ proposed: ["src/b/y"] }) });
		const userFolded = fold(one, [...one.view.collapsed, "src"]);
		const two = openArrivals({ folding: userFolded, tree: makeTree({ proposed: ["src/b/y", "src/a/x"] }) });
		expect(folded(two)).toEqual(["lib", "src"]);
	});

	it("may open a folder again once the user unfolded it and folded nothing since", () => {
		const one = openArrivals({ folding: start(makeTree()), tree: makeTree({ proposed: ["src/b/y"] }) });
		const userFolded = fold(one, [...one.view.collapsed, "src"]);
		const unfolded = fold(
			userFolded,
			[...userFolded.view.collapsed].filter((folder) => folder !== "src"),
		);
		const two = openArrivals({ folding: unfolded, tree: makeTree({ proposed: ["src/b/y", "src/a/x"] }) });
		expect(folded(two)).toEqual(["lib"]);
	});

	it("never closes a folder the user opened", () => {
		const userOpened = fold(start(makeTree()), ["src/a", "src/b"]);
		const next = openArrivals({ folding: userOpened, tree: makeTree({ proposed: ["lib/z"] }) });
		expect(folded(next)).toEqual(["src/a", "src/b"]);
	});

	it("opens the ancestors of several proposals in one push", () => {
		const next = openArrivals({ folding: start(makeTree()), tree: makeTree({ proposed: ["src/a/x", "lib/z"] }) });
		expect(folded(next)).toEqual(["src/b"]);
		expect(next.seen).toEqual(new Set(["src/a/x", "lib/z"]));
	});

	it("opens once for a spec approved when first seen that goes back to proposed", () => {
		const first = start(makeTree({ approved: ["src/a/x"] }));
		expect(first.seen.size).toBe(0);
		const next = openArrivals({ folding: first, tree: makeTree({ proposed: ["src/a/x"] }) });
		expect(folded(next)).toEqual(["lib", "src/b"]);
	});

	it("opens nothing for one seen proposed, approved, then proposed again", () => {
		const opened = openArrivals({ folding: start(makeTree()), tree: makeTree({ proposed: ["src/a/x"] }) });
		const approved = openArrivals({ folding: opened, tree: makeTree({ approved: ["src/a/x"] }) });
		const refolded = fold(approved, [...approved.view.collapsed, "src", "src/a"]);
		const again = openArrivals({ folding: refolded, tree: makeTree({ proposed: ["src/a/x"] }) });
		expect(again).toBe(refolded);
	});

	it("counts a proposal moved to another path as new there", () => {
		const opened = openArrivals({ folding: start(makeTree()), tree: makeTree({ proposed: ["src/a/x"] }) });
		const moved = openArrivals({ folding: opened, tree: makeTree({ proposed: ["lib/z"] }) });
		expect(folded(moved)).toEqual(["src/b"]);
		expect(moved.seen).toEqual(new Set(["src/a/x", "lib/z"]));
	});

	it("opens nothing for a removed proposal that is proposed again at the same path", () => {
		const opened = openArrivals({ folding: start(makeTree()), tree: makeTree({ proposed: ["src/a/x"] }) });
		const removed = openArrivals({ folding: opened, tree: makeTree() });
		const refolded = fold(removed, [...removed.view.collapsed, "src", "src/a"]);
		const again = openArrivals({ folding: refolded, tree: makeTree({ proposed: ["src/a/x"] }) });
		expect(again).toBe(refolded);
	});

	it("keeps the folding, seen and userFolded when the tree goes empty and comes back", () => {
		const opened = openArrivals({ folding: start(makeTree()), tree: makeTree({ proposed: ["src/a/x"] }) });
		const userFolded = fold(opened, [...opened.view.collapsed, "src/b/y"]);
		const gap = openArrivals({ folding: userFolded, tree: EMPTY });
		const back = openArrivals({ folding: gap, tree: makeTree({ proposed: ["src/a/x"] }) });
		expect(back).toBe(userFolded);
		expect(back.seen).toEqual(new Set(["src/a/x"]));
		expect(back.userFolded).toEqual(new Set(["src/b/y"]));
	});

	it("seeds the first tree after an empty one, keeping the filter, and counts nothing as user-folded", () => {
		const empty = startFolding({ tree: EMPTY });
		const filtered = applyChange({ folding: empty, view: { ...empty.view, query: "src" } });
		const first = openArrivals({ folding: filtered, tree: makeTree({ proposed: ["src/a/x"] }) });
		expect(first.arrived).toBe(true);
		expect(first.view.query).toBe("src");
		expect(folded(first)).toEqual(["lib", "src/b"]);
		expect(first.seen).toEqual(new Set(["src/a/x"]));
		expect(first.userFolded.size).toBe(0);
	});
});
