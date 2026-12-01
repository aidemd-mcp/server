import type { DerivedEpicStatus, EpicEntry, RoadmapRow, RoadmapSprint, Span } from "@/types/index.js";

/** The earliest start and latest end over the dated sprints, or null when none is dated. */
function spanOf(sprints: RoadmapSprint[]): Span | null {
	const spans = sprints.flatMap((sprint) => (sprint.span === null ? [] : [sprint.span]));
	if (spans.length === 0) return null;
	return {
		start: spans.map((span) => span.start).sort()[0],
		end: spans.map((span) => span.end).sort().reverse()[0],
	};
}

/**
 * A roadmap row for the epic `slug` (title `Title of <slug>` unless `title` is given), its span
 * taken from its dated sprints unless `span` is given. `unreadable` makes the epic note an unreadable
 * one with that reason.
 */
export default function makeRoadmapRow(input: {
	slug: string;
	title?: string;
	derived?: DerivedEpicStatus;
	sprints?: RoadmapSprint[];
	done?: number;
	total?: number;
	span?: Span | null;
	unreadable?: string;
}): RoadmapRow {
	const { slug, derived = "backlog", sprints = [], done = 0, total = 0, unreadable } = input;
	const counts = { done, total, derived };
	const epic: EpicEntry =
		unreadable === undefined
			? { state: "readable", slug, title: input.title ?? `Title of ${slug}`, status: "open", ...counts }
			: { state: "unreadable", slug, reason: unreadable, ...counts };
	return { epic, span: input.span === undefined ? spanOf(sprints) : input.span, sprints };
}
