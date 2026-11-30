import ROOT_FOLDER from "@/observer/page/shared/rootFolder/index.js";
import type { ModuleRow } from "@/observer/page/types/index.js";
import mapChildren from "@/observer/page/SessionView/mapChildren/index.js";

/**
 * The folders the intent tree starts collapsed: every folder with children, the root included, minus
 * every proper ancestor (the root, or a `/`-bounded prefix) of a module whose spec is proposed, so the
 * tree opens down to what waits for approval and is otherwise fully closed. An unreadable approval opens
 * nothing. `current` is accepted for the caller's signature; the working module does not open anything.
 */
export default function pickInitialCollapsed({ modules }: { modules: ModuleRow[]; current: string | null }): Set<string> {
	const children = mapChildren({ modules });
	const collapsed = new Set(modules.filter((module) => children.has(module.folder)).map((module) => module.folder));

	for (const module of modules) {
		if (module.approval !== "proposed" || module.folder === ROOT_FOLDER) continue;
		collapsed.delete(ROOT_FOLDER);
		const parts = module.folder.split("/");
		for (let end = 1; end < parts.length; end++) collapsed.delete(parts.slice(0, end).join("/"));
	}
	return collapsed;
}
