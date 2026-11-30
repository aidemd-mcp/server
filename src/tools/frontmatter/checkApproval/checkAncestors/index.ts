import listAncestorSpecs from "@/util/listAncestorSpecs/index.js";
import readApproval from "@/util/governedValue/readApproval/index.js";
import type { FrontmatterRefusal } from "../../types/index.js";

/**
 * Judges whether an intent spec may be approved: every spec above it must be
 * approved first. The ancestors of the folder holding the spec include the
 * spec itself (and, for the project root's spec, itself again at the root
 * level), so entries whose path is the spec's own are dropped. Every spec that
 * is not approved is named, root first. A spec with no recorded approval reads
 * as approved, and a spec with nothing above it passes. Returns null when
 * approval may proceed.
 */
export default async function checkAncestors({
	root,
	abs,
	rel,
}: {
	root: string;
	abs: string;
	rel: string;
}): Promise<FrontmatterRefusal | null> {
	const ancestors = await listAncestorSpecs({ root, target: abs });

	const specs = ancestors
		.filter((ancestor) => ancestor.relativePath !== rel)
		.map((ancestor) => ({ path: ancestor.relativePath, approval: readApproval({ content: ancestor.content }) }))
		.flatMap(({ path, approval }) => (approval === "approved" ? [] : [{ path, approval }]));

	if (specs.length === 0) return null;
	return { kind: "ancestors-not-approved", specs };
}
