import resolveModuleFolder from "@/util/resolveModuleFolder/index.js";
import digestSubtree from "@/util/digestSubtree/index.js";
import inspect from "@/util/specFolder/inspect/index.js";
import type { Blocker } from "@/util/specFolder/types/index.js";
import type { DiscardRefusal, Listing } from "../types/index.js";
import findUnproposed from "./findUnproposed/index.js";

/** The blockers relative to the folder, put in listing order, each as a project-relative path. */
function toProjectPaths({
	folder,
	blockers,
	order,
}: {
	folder: string;
	blockers: Blocker[];
	order: string[];
}): Blocker[] {
	const position = (blocker: Blocker): number => order.indexOf(blocker.path);
	return [...blockers]
		.sort((a, b) => position(a) - position(b))
		.map((blocker) => ({ ...blocker, path: blocker.path === "." ? folder : `${folder}/${blocker.path}` }));
}

/**
 * The read-only half of a discard: judges whether a planned module folder holds nothing
 * but proposed intent specs, at any depth, and if so lists everything a removal would
 * take with the confirm code that proves exactly that state. The folder must be a
 * module (not the project root, `.aide`, a hidden or build folder, a link), every entry
 * beneath it must be a readable intent spec recorded as `proposed` or an empty folder,
 * and a spec of its own must sit directly in it. Every reason it cannot be discarded is
 * reported together, in listing order. Writes nothing and reads nothing above the folder.
 */
export default async function list({
	root,
	path,
}: {
	root: string;
	path: string;
}): Promise<{ kind: "ready"; listing: Listing } | { kind: "refused"; refusal: DiscardRefusal }> {
	const located = await resolveModuleFolder({ root, path });
	if (located.kind !== "ok") return { kind: "refused", refusal: { kind: "folder", why: located.kind } };

	const inspected = await inspect({ dir: located.abs });
	const blockers = [...inspected.blockers, ...findUnproposed({ specs: inspected.specs })];
	if (blockers.length > 0) {
		const order = inspected.entries.map((entry) => entry.rel);
		return {
			kind: "refused",
			refusal: { kind: "blocked", blockers: toProjectPaths({ folder: located.rel, blockers, order }) },
		};
	}
	if (!inspected.hasOwnSpec) return { kind: "refused", refusal: { kind: "no-spec" } };

	// A file that cannot be read now, after inspect read every spec, changed under us: refuse the folder itself.
	const code = await digestSubtree({ subject: ["discard", located.rel], entries: inspected.entries }).catch(
		() => null,
	);
	if (code === null) {
		return {
			kind: "refused",
			refusal: { kind: "blocked", blockers: [{ path: located.rel, why: "unreadable" }] },
		};
	}

	return { kind: "ready", listing: { folder: located.rel, abs: located.abs, entries: inspected.entries, code } };
}
