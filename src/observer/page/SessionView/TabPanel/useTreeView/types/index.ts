import type { TreeView } from "@/observer/page/types/index.js";

/**
 * What the intent tree tab keeps beyond the user's own view: whether the first real tree has come,
 * the view itself, every folder whose spec has been seen proposed (so each opens the tree once), and
 * the folders the user folded and has not opened again (so an arrival never opens those).
 */
export type TreeFolding = { arrived: boolean; view: TreeView; seen: ReadonlySet<string>; userFolded: ReadonlySet<string> };
