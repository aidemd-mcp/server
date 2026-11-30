import type { TreeView } from "@/observer/page/types/index.js";
import type { TreeFolding } from "@/observer/page/SessionView/TabPanel/useTreeView/types/index.js";

/**
 * The folding after the user changes the view: a folder newly folded (`Collapse all` included) joins
 * `userFolded`, a folder newly opened (`Expand all` included) leaves it, and a change to the filter or
 * toggles alone touches neither.
 */
export default function applyChange({ folding, view }: { folding: TreeFolding; view: TreeView }): TreeFolding {
	const userFolded = new Set(folding.userFolded);
	for (const folder of view.collapsed) if (!folding.view.collapsed.has(folder)) userFolded.add(folder);
	for (const folder of folding.view.collapsed) if (!view.collapsed.has(folder)) userFolded.delete(folder);
	return { ...folding, view, userFolded };
}
