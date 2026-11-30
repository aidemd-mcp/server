import resolveModuleFolder from "@/util/resolveModuleFolder/index.js";
import digestSubtree from "@/util/digestSubtree/index.js";
import listAncestorSpecs from "@/util/listAncestorSpecs/index.js";
import inspect from "@/util/specFolder/inspect/index.js";
import type { Blocker, SpecFile } from "@/util/specFolder/types/index.js";
import type { FileChange, FileEdit, MovePlan, MoveRefusal } from "../types/index.js";
import findSessionMentions from "./findSessionMentions/index.js";
import planSpecEdit from "./planSpecEdit/index.js";
import resolveDestination from "./resolveDestination/index.js";

type Outcome = { kind: "ready"; plan: MovePlan } | { kind: "refused"; refusal: MoveRefusal };

/** This tool's own approval rule: proposed, approved and none may move; an approval that cannot be read may not. */
function findUnreadableApprovals({ specs }: { specs: SpecFile[] }): Blocker[] {
	return specs.filter((spec) => spec.approval === "unreadable").map((spec) => ({ path: spec.rel, why: "approval-unreadable" }));
}

/** The blockers relative to the folder, put in listing order, each as a project-relative path. */
function toProjectPaths({ folder, blockers, order }: { folder: string; blockers: Blocker[]; order: string[] }): Blocker[] {
	const position = (blocker: Blocker): number => order.indexOf(blocker.path);
	return [...blockers]
		.sort((a, b) => position(a) - position(b))
		.map((blocker) => ({ ...blocker, path: blocker.path === "." ? folder : `${folder}/${blocker.path}` }));
}

/**
 * The read-only half of a move, run by the preview and again by the confirmed call: judges
 * that the source is a planned module folder holding only intent specs at any depth (an
 * approval that cannot be read refuses; proposed, approved and none pass), that a spec
 * of its own sits directly in it, that the destination can be reached and that an intent
 * spec lies above it, then plans every spec's correction and reads the session record's
 * mentions. Every blocker is reported together. The code is the digest of both paths and
 * of every entry and byte in the folder, so a confirmed call can only act on exactly this
 * state. Writes nothing.
 */
export default async function prepare({
	root,
	from,
	to,
}: {
	root: string;
	from: string;
	to: string;
}): Promise<Outcome> {
	const located = await resolveModuleFolder({ root, path: from });
	if (located.kind !== "ok") return { kind: "refused", refusal: { kind: "source", folder: located.kind } };

	const inspected = await inspect({ dir: located.abs });
	const blockers = [...inspected.blockers, ...findUnreadableApprovals({ specs: inspected.specs })];
	if (blockers.length > 0) {
		const order = inspected.entries.map((entry) => entry.rel);
		return { kind: "refused", refusal: { kind: "blocked", blockers: toProjectPaths({ folder: located.rel, blockers, order }) } };
	}
	if (!inspected.hasOwnSpec) return { kind: "refused", refusal: { kind: "no-spec" } };

	const destination = await resolveDestination({ root: located.root, to, source: { abs: located.abs, rel: located.rel } });
	if (destination.kind === "refused") return destination;

	const above = await listAncestorSpecs({ root: located.root, target: destination.abs });
	if (above.length === 0) return { kind: "refused", refusal: { kind: "no-spec-above" } };

	const changes: FileChange[] = [];
	const edits: FileEdit[] = [];
	const keptScopes: { file: string; scope: string }[] = [];
	for (const spec of inspected.specs) {
		const planned = planSpecEdit({ spec, from: located.rel, to: destination.rel });
		if (planned.kind === "refused") return planned;
		if (planned.change) changes.push(planned.change);
		if (planned.edit) edits.push(planned.edit);
		if (planned.keptScope !== null) keptScopes.push({ file: `${located.rel}/${spec.rel}`, scope: planned.keptScope });
	}

	const session = await findSessionMentions({ root: located.root, rel: located.rel });

	// A file that cannot be read now, after inspect read every spec, changed under us: refuse the folder itself.
	const code = await digestSubtree({ subject: ["move", located.rel, destination.rel], entries: inspected.entries }).catch(() => null);
	if (code === null) {
		return { kind: "refused", refusal: { kind: "blocked", blockers: [{ path: located.rel, why: "unreadable" }] } };
	}

	return {
		kind: "ready",
		plan: {
			root: located.root,
			from: located.rel,
			to: destination.rel,
			fromAbs: located.abs,
			toAbs: destination.abs,
			caseOnly: destination.caseOnly,
			newFolders: destination.newFolders,
			entries: inspected.entries,
			specs: inspected.specs,
			changes,
			edits,
			keptScopes,
			session,
			code,
		},
	};
}
