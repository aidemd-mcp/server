import { useState } from "react";
import type { TreePanelModel, TreeView } from "@/observer/page/types/index.js";
import applyChange from "./applyChange/index.js";
import openArrivals from "./openArrivals/index.js";
import startFolding from "./startFolding/index.js";

/**
 * The intent tree tab's state, held above the tab panel so the filter, the two toggles and the
 * folded folders survive a trip to another tab (the handoff keeps them in the one viewer state).
 * Folding starts from the model's own collapsed set and is seeded again once the tree's modules
 * first arrive, so it follows the first real tree rather than the empty one drawn before the status
 * came; the filter and toggles are left as the user set them. A proposal that arrives while the page
 * is open opens the tree down to it once (`openArrivals`), never a folder the user folded
 * (`applyChange` records those), and an empty tree after arrival leaves the folding as it was.
 */
export default function useTreeView({ tree }: { tree: TreePanelModel }): [TreeView, (view: TreeView) => void] {
	const [folding, setFolding] = useState(() => startFolding({ tree }));
	const current = openArrivals({ folding, tree });

	// Adjusting state while rendering is React's way to follow a prop change without an extra paint.
	if (current !== folding) setFolding(current);
	return [current.view, (view) => setFolding(applyChange({ folding: current, view }))];
}
