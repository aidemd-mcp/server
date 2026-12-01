import type { Span } from "@/service/observer/kanban/types/index.js";

/** What a sprint is ordered by: its name and the span `resolveSpan` found for it. */
interface SprintKey {
	name: string;
	span: Span | null;
}

/** Orders sprints by `span.start`, then name; a sprint with no span comes after every dated one, by name. */
export default function compareSprints(left: SprintKey, right: SprintKey): number {
	if (left.span !== null && right.span !== null && left.span.start !== right.span.start) {
		return left.span.start < right.span.start ? -1 : 1;
	}
	if (left.span !== null && right.span === null) return -1;
	if (left.span === null && right.span !== null) return 1;
	return left.name.localeCompare(right.name);
}
