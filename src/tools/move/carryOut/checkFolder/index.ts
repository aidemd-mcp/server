import { relative } from "node:path";
import inspect from "@/util/specFolder/inspect/index.js";
import type { MovePlan } from "../../types/index.js";

/**
 * Whether the folder at `dir` is exactly what the plan says: no blocker, exactly the planned
 * entries (same paths, same kinds) and every spec holding its planned bytes, the original ones
 * or, with `edited`, the corrected ones. Answers with the first difference as a sentence naming
 * its project path, or null when there is none. Reads only.
 */
export default async function checkFolder({
	dir,
	plan,
	edited,
}: {
	dir: string;
	plan: MovePlan;
	edited: boolean;
}): Promise<string | null> {
	const label = relative(plan.root, dir).replace(/\\/g, "/");
	const named = (rel: string): string => (rel === "." ? label : `${label}/${rel}`);

	const found = await inspect({ dir });

	const [blocker] = found.blockers;
	if (blocker) return `${named(blocker.path)} is not allowed in a moved folder (${blocker.why}).`;

	const planned = new Map(plan.entries.map((entry) => [entry.rel, entry.kind]));
	const present = new Map(found.entries.map((entry) => [entry.rel, entry.kind]));
	for (const [rel, kind] of present) {
		if (!planned.has(rel)) return `${named(rel)} was not there when the move was previewed.`;
		if (planned.get(rel) !== kind) return `${named(rel)} is now a ${kind}.`;
	}
	for (const rel of planned.keys()) {
		if (!present.has(rel)) return `${named(rel)} is no longer there.`;
	}

	const edits = new Map(plan.edits.map((edit) => [edit.rel, edit.next]));
	for (const spec of plan.specs) {
		const expected = edited ? (edits.get(spec.rel) ?? spec.bytes) : spec.bytes;
		const actual = found.specs.find((candidate) => candidate.rel === spec.rel);
		if (!actual || !actual.bytes.equals(expected)) return `${named(spec.rel)} no longer holds the bytes that were planned.`;
	}
	return null;
}
