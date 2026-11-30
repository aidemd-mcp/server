import type { Blocker, SpecFile } from "@/util/specFolder/types/index.js";

const WHY: Readonly<Record<Exclude<SpecFile["approval"], "proposed">, Blocker["why"]>> = {
	approved: "approved",
	none: "no-approval",
	unreadable: "approval-unreadable",
};

/**
 * This tool's own approval rule: only a spec recorded as `proposed` may be discarded.
 * Returns one blocker per spec that is not, with the spec's `rel` as its path, in the
 * order given. Pure: a verdict on the approvals already read.
 */
export default function findUnproposed({ specs }: { specs: SpecFile[] }): Blocker[] {
	const blockers: Blocker[] = [];
	for (const spec of specs) {
		if (spec.approval === "proposed") continue;
		blockers.push({ path: spec.rel, why: WHY[spec.approval] });
	}
	return blockers;
}
