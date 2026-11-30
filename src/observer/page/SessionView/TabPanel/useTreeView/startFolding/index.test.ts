import { describe, expect, it } from "vitest";
import type { ModuleRow, TreePanelModel } from "@/observer/page/types/index.js";
import buildTreeModel from "@/observer/page/SessionView/buildTreeModel/index.js";
import startFolding from "./index.js";

function makeModule(folder: string, approval?: ModuleRow["approval"]): ModuleRow {
	return { folder, label: folder, description: null, alignment: "aligned", intentFile: `${folder}/.aide`, brief: null, plan: null, todo: null, research: null, malformed: [], approval };
}

describe("startFolding", () => {
	it("starts arrived, with the model's folding, the proposals seen and nothing folded by the user", () => {
		const tree = buildTreeModel({
			modules: [makeModule("."), makeModule("src"), makeModule("src/a", "proposed"), makeModule("src/b", "approved")],
			current: null,
			currentLabel: null,
		});
		const folding = startFolding({ tree });
		expect(folding.arrived).toBe(true);
		expect(folding.view.collapsed).toEqual(new Set(tree.initialCollapsed));
		expect(folding.seen).toEqual(new Set(["src/a"]));
		expect(folding.userFolded.size).toBe(0);
	});

	it("starts not arrived with nothing seen for an unavailable tree", () => {
		const folding = startFolding({ tree: { kind: "unavailable" } as TreePanelModel });
		expect(folding.arrived).toBe(false);
		expect(folding.seen.size).toBe(0);
		expect(folding.view.collapsed.size).toBe(0);
	});

	it("starts not arrived for a tree with no entries", () => {
		const tree = { kind: "tree", entries: [], counts: { modules: 0, misaligned: 0, openWork: 0 }, initialCollapsed: [] } as TreePanelModel;
		expect(startFolding({ tree }).arrived).toBe(false);
	});
});
