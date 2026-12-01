import resolveSpan from "@/service/observer/kanban/shared/resolveSpan/index.js";
import type { BoardTask, EpicEntry, SprintNote, Span } from "@/service/observer/kanban/types/index.js";

/** The earliest start and latest end over the dated sprints the given tasks name; null when none is dated. */
function spanOfTasks({ tasks, spans }: { tasks: BoardTask[]; spans: ReadonlyMap<string, Span> }): Span | null {
	const named = tasks.flatMap((task) => {
		const span = task.state === "readable" && task.sprint !== undefined ? spans.get(task.sprint) : undefined;
		return span === undefined ? [] : [span];
	});
	if (named.length === 0) return null;
	return {
		start: named.reduce((earliest, span) => (span.start < earliest ? span.start : earliest), named[0].start),
		end: named.reduce((latest, span) => (span.end > latest ? span.end : latest), named[0].end),
	};
}

/** Orders by `span.start`, then `span.end`, then slug; an epic with no span comes after every dated one, by slug. */
function compareEpics(left: { epic: EpicEntry; span: Span | null }, right: { epic: EpicEntry; span: Span | null }): number {
	if (left.span !== null && right.span !== null) {
		if (left.span.start !== right.span.start) return left.span.start < right.span.start ? -1 : 1;
		if (left.span.end !== right.span.end) return left.span.end < right.span.end ? -1 : 1;
	}
	if (left.span !== null && right.span === null) return -1;
	if (left.span === null && right.span !== null) return 1;
	return left.epic.slug.localeCompare(right.epic.slug);
}

/**
 * Gives each epic its span and puts the epics in roadmap order. An epic's span runs from the earliest
 * start to the latest end of the dated sprints its tasks name, archived tasks included; an epic whose
 * tasks name no dated sprint has none. Epics sort by span start, then span end, then slug, and epics
 * with no span follow, by slug. Pure; never throws; does not mutate its input.
 */
export default function orderEpics({
	epics,
	tasks,
	sprints,
}: {
	epics: EpicEntry[];
	tasks: BoardTask[];
	sprints: SprintNote[];
}): { epic: EpicEntry; span: Span | null }[] {
	const spans = new Map<string, Span>();
	for (const note of sprints) {
		const span = resolveSpan(note);
		if (span !== null) spans.set(note.name, span);
	}

	return epics
		.map((epic) => ({
			epic,
			span: spanOfTasks({ tasks: tasks.filter((task) => task.state === "readable" && task.epic === epic.slug), spans }),
		}))
		.sort(compareEpics);
}
