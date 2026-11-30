import type {
	AvailableRoadmap,
	BoardTask,
	EpicEntry,
	ParsedRoadmap,
	RoadmapEntry,
	RoadmapSection,
	TaskMark,
} from "@/service/observer/kanban/types/index.js";

/** The task with `mark` added to its marks, unchanged when it already carries it. */
function withMark({ task, mark }: { task: BoardTask; mark: TaskMark }): BoardTask {
	const marks = task.marks ?? [];
	return marks.includes(mark) ? task : { ...task, marks: [...marks, mark] };
}

/**
 * Resolves one roadmap list into entries. A slug repeated in the list keeps its first position and
 * the later copies are dropped, the kept task marked `duplicated`; a slug naming no task becomes a
 * `missing` entry. `aboveBlockers` lists the task's own blockers that this list ranks after it, and
 * the task is then marked `above-blocker`.
 */
function buildEntries({
	slugs,
	tasks,
	blocks,
}: {
	slugs: string[];
	tasks: Map<string, BoardTask>;
	blocks: Map<string, string[]>;
}): RoadmapEntry[] {
	const positions = new Map<string, number>();
	for (const [index, slug] of slugs.entries()) if (!positions.has(slug)) positions.set(slug, index + 1);
	const repeated = new Set(slugs.filter((slug, index) => positions.get(slug) !== index + 1));

	return [...positions].map(([slug, rank]): RoadmapEntry => {
		const task = tasks.get(slug);
		if (task === undefined) return { kind: "missing", rank, slug };

		const blockedBy = task.state === "readable" ? (task.blockedBy ?? []) : [];
		const aboveBlockers = [...new Set(blockedBy)].filter((blocker) => (positions.get(blocker) ?? 0) > rank);
		let marked = task;
		if (repeated.has(slug)) marked = withMark({ task: marked, mark: "duplicated" });
		if (aboveBlockers.length > 0) marked = withMark({ task: marked, mark: "above-blocker" });
		return { kind: "task", rank, task: marked, blocks: blocks.get(slug) ?? [], aboveBlockers };
	});
}

/**
 * Builds the roadmap view from the parsed `roadmap.md`, every task read and the epic entries with
 * their counts. Each parsed section becomes a ranked section for its epic (or a `missing` epic when
 * no note has that slug); open epics the roadmap has no section for follow as unranked sections with
 * no entries. Tasks that name an epic but sit in no roadmap list are that section's `unranked`;
 * tasks with no epic and in no list are `unrankedUnplanned`. Archived tasks are never unranked.
 * Listed tasks stay wherever the roadmap lists them, whatever their own `epic` says. Pure; never throws.
 */
export default function buildRoadmap({
	parsed,
	tasks,
	epics,
	blocks,
}: {
	parsed: ParsedRoadmap;
	tasks: BoardTask[];
	epics: EpicEntry[];
	blocks: Map<string, string[]>;
}): Pick<AvailableRoadmap, "sections" | "unplanned" | "unrankedUnplanned"> {
	const taskBySlug = new Map(tasks.map((task) => [task.slug, task]));
	const epicBySlug = new Map(epics.map((epic) => [epic.slug, epic]));
	const listed = new Set([...parsed.sections.flatMap((section) => section.entries), ...parsed.unplanned]);

	const unrankedOf = (isMember: (task: BoardTask) => boolean): BoardTask[] =>
		tasks
			.filter((task) => task.column !== "archive" && !listed.has(task.slug) && isMember(task))
			.map((task) => withMark({ task, mark: "unranked" }));
	const unrankedOfEpic = (slug: string): BoardTask[] =>
		unrankedOf((task) => task.state === "readable" && task.epic === slug);

	// A slug with two sections gives its unranked tasks to the first, so none is listed twice.
	const claimed = new Set<string>();
	const sections = parsed.sections.map((section): RoadmapSection => {
		const unranked = claimed.has(section.epicSlug) ? [] : unrankedOfEpic(section.epicSlug);
		claimed.add(section.epicSlug);
		return {
			epic: epicBySlug.get(section.epicSlug) ?? { state: "missing", slug: section.epicSlug },
			ranked: true,
			entries: buildEntries({ slugs: section.entries, tasks: taskBySlug, blocks }),
			unranked,
		};
	});

	const sectioned = new Set(parsed.sections.map((section) => section.epicSlug));
	const unplannedEpics = epics
		.filter((epic) => epic.state === "readable" && epic.status !== "done" && !sectioned.has(epic.slug))
		.map((epic): RoadmapSection => ({ epic, ranked: false, entries: [], unranked: unrankedOfEpic(epic.slug) }));

	return {
		sections: [...sections, ...unplannedEpics],
		unplanned: buildEntries({ slugs: parsed.unplanned, tasks: taskBySlug, blocks }),
		unrankedUnplanned: unrankedOf((task) => task.state !== "readable" || task.epic === undefined),
	};
}
