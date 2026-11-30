import type { TreePanelModel } from "@/observer/page/types/index.js";
import type { TreeFolding } from "@/observer/page/SessionView/TabPanel/useTreeView/types/index.js";
import listProposed from "@/observer/page/SessionView/TabPanel/useTreeView/listProposed/index.js";
import pickCollapsed from "@/observer/page/SessionView/TabPanel/useTreeView/pickCollapsed/index.js";

/**
 * The folding after a tree push. The first real tree seeds the folded folders from the model and keeps
 * the filter and toggles; after that every proposed spec not seen before opens its ancestors, except
 * the ones the user folded, and is remembered, so a spec that leaves proposed and returns opens
 * nothing again. It only removes from `collapsed`. Returns the same object when nothing changes.
 */
export default function openArrivals({ folding, tree }: { folding: TreeFolding; tree: TreePanelModel }): TreeFolding {
	if (tree.kind !== "tree" || tree.entries.length === 0) return folding;
	if (!folding.arrived) {
		return { ...folding, arrived: true, view: { ...folding.view, collapsed: pickCollapsed({ tree }) }, seen: new Set(listProposed({ tree })) };
	}

	const arrivals = tree.entries.filter((entry) => entry.approval === "proposed" && !folding.seen.has(entry.folder));
	if (arrivals.length === 0) return folding;

	const collapsed = new Set(folding.view.collapsed);
	for (const entry of arrivals) for (const ancestor of entry.ancestors) if (!folding.userFolded.has(ancestor)) collapsed.delete(ancestor);
	const seen = new Set([...folding.seen, ...arrivals.map((entry) => entry.folder)]);
	return { ...folding, view: { ...folding.view, collapsed }, seen };
}
