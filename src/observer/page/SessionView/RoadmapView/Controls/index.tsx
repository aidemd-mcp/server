import type { DerivedEpicStatus, SprintStatus } from "@/types/index.js";
import type { FilterOption, RoadmapViewState, TimelineModel, TimelineScale } from "@/observer/page/types/index.js";
import FilterMenu from "@/observer/page/SessionView/shared/FilterMenu/index.js";
import NO_EPIC from "@/observer/page/SessionView/shared/noEpic/index.js";
import ViewSheet from "@/observer/page/SessionView/shared/ViewSheet/index.js";
import describeHidden from "@/observer/page/SessionView/shared/describeHidden/index.js";

const HIERARCHIES: { id: RoadmapViewState["hierarchy"]; label: string }[] = [
	{ id: "epics", label: "Epics" },
	{ id: "sprints", label: "Epics and sprints" },
];

const SCALES: { id: TimelineScale; label: string }[] = [
	{ id: "weeks", label: "Weeks" },
	{ id: "months", label: "Months" },
	{ id: "quarters", label: "Quarters" },
];

const EPIC_STATUSES: { id: DerivedEpicStatus; label: string }[] = [
	{ id: "backlog", label: "Backlog" },
	{ id: "in-progress", label: "In Progress" },
	{ id: "done", label: "Done" },
];

const SPRINT_STATUSES: { id: SprintStatus | "unknown"; label: string }[] = [
	{ id: "planned", label: "Planned" },
	{ id: "active", label: "Active" },
	{ id: "closed", label: "Closed" },
	{ id: "unknown", label: "Unknown status" },
];

/** The status menu's options: one group per kind, each value `epic:<status>` or `sprint:<status>`. */
const STATUS_OPTIONS: FilterOption[] = [
	...EPIC_STATUSES.map((status) => ({ value: `epic:${status.id}`, label: status.label, group: "Epic status" })),
	...SPRINT_STATUSES.map((status) => ({ value: `sprint:${status.id}`, label: status.label, group: "Sprint status" })),
];

const ALL_EPIC_STATUSES = EPIC_STATUSES.map((status) => status.id);
const ALL_SPRINT_STATUSES = SPRINT_STATUSES.map((status) => status.id);

/** The values the status menu shows ticked: every status that is on. */
function listChosenStatuses(view: RoadmapViewState): string[] {
	return [...view.epicStatuses.map((status) => `epic:${status}`), ...view.sprintStatuses.map((status) => `sprint:${status}`)];
}

/** How many filters narrow the view: the status menu when a status is off, then the epic and sprint menus when anything is chosen. */
function countNarrowed(view: RoadmapViewState): number {
	const statusOff = view.epicStatuses.length < ALL_EPIC_STATUSES.length || view.sprintStatuses.length < ALL_SPRINT_STATUSES.length;
	return [statusOff, view.epics.length > 0, view.sprints.length > 0].filter(Boolean).length;
}

/**
 * The Roadmap view's controls, nothing more: a `Hierarchy` segment (`Epics`, `Epics and sprints`;
 * picking one clears the single toggles), a `Scale` segment (`Weeks`, `Months`, `Quarters`), the `Status`
 * (Epic status and Sprint status groups), `Epic` (titles, then `No epic`) and `Sprint` menus, and,
 * while rows are held back, `<n> rows hidden` with `Show all`, which turns every status on and clears
 * both choices. On a phone they sit inside the `View` sheet, numbered by the narrowed filters. Every
 * change calls `onChange` with the whole new state.
 */
export default function Controls({
	view,
	options,
	hidden,
	narrow,
	onChange,
}: {
	view: RoadmapViewState;
	options: TimelineModel["options"];
	hidden: number;
	narrow: boolean;
	onChange(next: RoadmapViewState): void;
}) {
	const epicOptions: FilterOption[] = [
		...options.epics.map((epic) => ({ value: epic.slug, label: epic.title })),
		...(options.hasNoEpic ? [{ value: NO_EPIC, label: "No epic" }] : []),
	];
	const sprintOptions: FilterOption[] = options.sprints.map((name) => ({ value: name, label: name }));
	const changeStatuses = (chosen: string[]) =>
		onChange({
			...view,
			epicStatuses: ALL_EPIC_STATUSES.filter((status) => chosen.includes(`epic:${status}`)),
			sprintStatuses: ALL_SPRINT_STATUSES.filter((status) => chosen.includes(`sprint:${status}`)),
		});
	const controls = (
		<div className="pl-controls">
			<div className="av-seg" role="group" aria-label="Hierarchy">
				{HIERARCHIES.map((hierarchy) => (
					<button
						key={hierarchy.id}
						type="button"
						aria-pressed={view.hierarchy === hierarchy.id}
						onClick={() => onChange({ ...view, hierarchy: hierarchy.id, toggled: {} })}
					>
						{hierarchy.label}
					</button>
				))}
			</div>
			<div className="av-seg" role="group" aria-label="Scale">
				{SCALES.map((scale) => (
					<button key={scale.id} type="button" aria-pressed={view.scale === scale.id} onClick={() => onChange({ ...view, scale: scale.id })}>
						{scale.label}
					</button>
				))}
			</div>
			<FilterMenu label="Status" options={STATUS_OPTIONS} chosen={listChosenStatuses(view)} onChange={changeStatuses} />
			<FilterMenu label="Epic" options={epicOptions} chosen={view.epics} onChange={(epics) => onChange({ ...view, epics })} />
			<FilterMenu label="Sprint" options={sprintOptions} chosen={view.sprints} onChange={(sprints) => onChange({ ...view, sprints })} />
			{hidden > 0 && (
				<span className="pl-hidden">
					<span className="t2" role="status">
						{describeHidden({ count: hidden })}
					</span>
					<button
						type="button"
						className="av-btn"
						onClick={() => onChange({ ...view, epicStatuses: ALL_EPIC_STATUSES, sprintStatuses: ALL_SPRINT_STATUSES, epics: [], sprints: [] })}
					>
						Show all
					</button>
				</span>
			)}
		</div>
	);
	return narrow ? <ViewSheet active={countNarrowed(view)}>{controls}</ViewSheet> : controls;
}
