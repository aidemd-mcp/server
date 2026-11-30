import type { GovernedKind } from "@/util/governedValue/types/index.js";
import type { FrontmatterRefusal } from "../types/index.js";
import checkAncestors from "./checkAncestors/index.js";
import checkOwnSpec from "./checkOwnSpec/index.js";

/**
 * Guards the move to `approved`; the orchestrator calls it only when the
 * requested value is `approved`. An intent spec is approved only after every
 * spec above it; a plan or brief only after the spec of its own folder; a todo
 * list needs no spec. Reads other specs and never writes any. Returns null
 * when approval may proceed.
 */
export default async function checkApproval({
	root,
	abs,
	rel,
	kind,
}: {
	root: string;
	abs: string;
	rel: string;
	kind: GovernedKind;
}): Promise<FrontmatterRefusal | null> {
	if (kind === "intent-spec") return checkAncestors({ root, abs, rel });
	if (kind === "plan" || kind === "brief") return checkOwnSpec({ root, abs, kind });
	return null;
}
