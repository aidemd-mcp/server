import { describe, expect, it } from "vitest";
import type { ModuleRow, TreePanelModel } from "@/observer/page/types/index.js";
import buildTreeModel from "@/observer/page/SessionView/buildTreeModel/index.js";
import listProposed from "./index.js";

function makeModule(folder: string, approval?: ModuleRow["approval"]): ModuleRow {
	return { folder, label: folder, description: null, alignment: "aligned", intentFile: `${folder}/.aide`, brief: null, plan: null, todo: null, research: null, malformed: [], approval };
}

describe("listProposed", () => {
	it("lists the folders of proposed specs only, in tree order", () => {
		const tree = buildTreeModel({
			modules: [makeModule("."), makeModule("src"), makeModule("src/a", "proposed"), makeModule("src/b", "approved"), makeModule("src/c", "unreadable"), makeModule("lib", "proposed")],
			current: null,
			currentLabel: null,
		});
		expect(listProposed({ tree })).toEqual(["src/a", "lib"]);
	});

	it("lists nothing for a tree with no proposals", () => {
		const tree = buildTreeModel({ modules: [makeModule("."), makeModule("src", "approved")], current: null, currentLabel: null });
		expect(listProposed({ tree })).toEqual([]);
	});

	it("lists nothing for an unavailable tree", () => {
		expect(listProposed({ tree: { kind: "unavailable" } as TreePanelModel })).toEqual([]);
	});
});
