import type { TreePanelModel } from "@/observer/page/types/index.js";
import type { TreeFolding } from "@/observer/page/SessionView/TabPanel/useTreeView/types/index.js";
import initTreeView from "@/observer/page/SessionView/TabPanel/useTreeView/initTreeView/index.js";
import listProposed from "@/observer/page/SessionView/TabPanel/useTreeView/listProposed/index.js";

/** The folding of a tree tab nobody has touched: the untouched view, the proposals already on the page counted as seen, nothing folded by the user. */
export default function startFolding({ tree }: { tree: TreePanelModel }): TreeFolding {
	return {
		arrived: tree.kind === "tree" && tree.entries.length > 0,
		view: initTreeView({ tree }),
		seen: new Set(listProposed({ tree })),
		userFolded: new Set(),
	};
}
