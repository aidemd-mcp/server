import type { TreePanelModel } from "@/observer/page/types/index.js";

/** The folders whose intent spec is proposed, in tree order; none for a project with no tree. */
export default function listProposed({ tree }: { tree: TreePanelModel }): string[] {
	if (tree.kind !== "tree") return [];
	return tree.entries.filter((entry) => entry.approval === "proposed").map((entry) => entry.folder);
}
