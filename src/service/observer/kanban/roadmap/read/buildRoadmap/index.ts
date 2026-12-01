import countSprints from "@/service/observer/kanban/roadmap/read/buildRoadmap/countSprints/index.js";
import compareSprints from "@/service/observer/kanban/shared/compareSprints/index.js";
import orderEpics from "@/service/observer/kanban/shared/orderEpics/index.js";
import resolveSpan from "@/service/observer/kanban/shared/resolveSpan/index.js";
import type {
	AvailableRoadmap,
	BoardTask,
	EpicEntry,
	RoadmapAxisSprint,
	SprintNote,
} from "@/service/observer/kanban/types/index.js";

/** The dated sprint notes as axis entries, in `compareSprints` order. */
function buildAxis(sprints: SprintNote[]): RoadmapAxisSprint[] {
	return sprints
		.flatMap((note) => {
			const span = resolveSpan(note);
			return note.state === "readable" && span !== null
				? [{ name: note.name, status: note.status, start: span.start, end: span.end }]
				: [];
		})
		.sort((left, right) =>
			compareSprints(
				{ name: left.name, span: { start: left.start, end: left.end } },
				{ name: right.name, span: { start: right.start, end: right.end } },
			),
		);
}

/**
 * Derives the roadmap from the tasks' own fields and the sprint and epic notes; nothing else decides
 * what it shows. Every epic note has a row (unreadable and done ones included) in `orderEpics`
 * order, each with its span and the sprints its readable tasks name. `noEpic` counts the sprints of
 * readable tasks that name no epic or one no note describes. `sprints` is the time axis: every dated
 * sprint note, with tasks or without. It carries no task, slug or blocker. Pure; never throws.
 */
export default function buildRoadmap({
	tasks,
	sprints,
	epics,
}: {
	tasks: BoardTask[];
	sprints: SprintNote[];
	epics: EpicEntry[];
}): Pick<AvailableRoadmap, "rows" | "noEpic" | "sprints"> {
	const known = new Set(epics.map((epic) => epic.slug));

	return {
		rows: orderEpics({ epics, tasks, sprints }).map(({ epic, span }) => ({
			epic,
			span,
			sprints: countSprints({
				tasks: tasks.filter((task) => task.state === "readable" && task.epic === epic.slug),
				sprints,
			}),
		})),
		noEpic: countSprints({
			tasks: tasks.filter((task) => task.state === "readable" && (task.epic === undefined || !known.has(task.epic))),
			sprints,
		}),
		sprints: buildAxis(sprints),
	};
}
