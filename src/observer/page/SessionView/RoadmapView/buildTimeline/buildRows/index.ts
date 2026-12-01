import type { AvailableRoadmap, RoadmapRow, RoadmapSprint, Span } from "@/types/index.js";
import type { RoadmapViewState, TimelineAxis, TimelineBar, TimelineRow, TimelineTone } from "@/observer/page/types/index.js";
import NO_EPIC from "@/observer/page/SessionView/shared/noEpic/index.js";
import formatDay from "@/observer/page/SessionView/RoadmapView/days/formatDay/index.js";
import toDayNumber from "@/observer/page/SessionView/RoadmapView/days/toDayNumber/index.js";
import describeStatus from "../shared/describeStatus/index.js";
import filterRows from "./filterRows/index.js";

/** The narrowest a bar is drawn, so a one-day sprint at Quarters can still be seen and hit. */
const MIN_BAR_PX = 4;

type Group = { rows: RoadmapRow[]; noEpic: RoadmapSprint[] };

function buildBar({ span, axis, tone }: { span: Span | null; axis: TimelineAxis; tone: TimelineTone }): TimelineBar | null {
	if (span === null) return null;
	const start = toDayNumber(span.start);
	const days = toDayNumber(span.end) - start + 1;
	return {
		left: (start - toDayNumber(axis.first)) * axis.pxPerDay,
		width: Math.max(MIN_BAR_PX, days * axis.pxPerDay),
		tone,
	};
}

function buildDates({ span, today, undated }: { span: Span | null; today: string; undated: string }) {
	return span === null
		? { start: null, end: null, undated }
		: { start: formatDay({ day: span.start, today }), end: formatDay({ day: span.end, today }), undated: null };
}

function buildSprintRow({
	sprint,
	epic,
	axis,
	today,
}: {
	sprint: RoadmapSprint;
	epic: string;
	axis: TimelineAxis;
	today: string;
}): TimelineRow {
	const { word, tone } = describeStatus({ kind: "sprint", status: sprint.status });
	const dates = buildDates({ span: sprint.span, today, undated: "No dates" });
	const when = dates.start === null ? "no dates" : `${dates.start} to ${dates.end}`;
	return {
		kind: "sprint",
		key: `${epic}/${sprint.name}`,
		name: sprint.name,
		epic: epic === NO_EPIC ? null : epic,
		progress: `${sprint.done}/${sprint.total} done`,
		label: `${sprint.name}, ${word}, ${when}, ${sprint.done} of ${sprint.total} done`,
		status: word,
		...dates,
		bar: buildBar({ span: sprint.span, axis, tone }),
		reason: sprint.unreadable ?? null,
	};
}

function buildEpicRow({ row, open, axis, today }: { row: RoadmapRow; open: boolean; axis: TimelineAxis; today: string }): TimelineRow {
	const { epic } = row;
	const { word, tone } = describeStatus({ kind: "epic", status: epic.derived });
	return {
		kind: "epic",
		key: epic.slug,
		title: epic.state === "readable" ? epic.title : epic.slug,
		progress: `${epic.done}/${epic.total}`,
		open,
		canOpen: row.sprints.length > 0,
		status: word,
		...buildDates({ span: row.span, today, undated: "Not scheduled" }),
		bar: buildBar({ span: row.span, axis, tone }),
		reason: epic.state === "unreadable" ? epic.reason : null,
	};
}

function isOpen({ key, view }: { key: string; view: RoadmapViewState }): boolean {
	return view.toggled[key] ?? view.hierarchy === "sprints";
}

/** How many rows a group draws at the view's hierarchy: every epic, its sprints when open, the No epic row when it has sprints. */
function countRows({ group, view }: { group: Group; view: RoadmapViewState }): number {
	const epics = group.rows.reduce((sum, row) => sum + 1 + (isOpen({ key: row.epic.slug, view }) ? row.sprints.length : 0), 0);
	return epics + (group.noEpic.length === 0 ? 0 : 1 + (isOpen({ key: NO_EPIC, view }) ? group.noEpic.length : 0));
}

/**
 * The timeline's rows after the filters: an epic row per epic in the read's order, open by the
 * view's own toggle or else its hierarchy and followed by its sprint rows, then the No epic row
 * when it has sprints (no status, dates, progress or bar). `hidden` is the rows that would be drawn
 * at this hierarchy with no filter, less the rows drawn.
 */
export default function buildRows({
	result,
	view,
	axis,
	today,
}: {
	result: AvailableRoadmap;
	view: RoadmapViewState;
	axis: TimelineAxis;
	today: string;
}): { rows: TimelineRow[]; hidden: number } {
	const shown = filterRows({ result, view });
	const rows = shown.rows.flatMap((row) => {
		const open = isOpen({ key: row.epic.slug, view });
		const sprints = open ? row.sprints.map((sprint) => buildSprintRow({ sprint, epic: row.epic.slug, axis, today })) : [];
		return [buildEpicRow({ row, open, axis, today }), ...sprints];
	});
	if (shown.noEpic.length > 0) {
		const open = isOpen({ key: NO_EPIC, view });
		rows.push({
			kind: "epic",
			key: NO_EPIC,
			title: "No epic",
			progress: null,
			open,
			canOpen: true,
			status: null,
			start: null,
			end: null,
			undated: null,
			bar: null,
			reason: null,
		});
		if (open) rows.push(...shown.noEpic.map((sprint) => buildSprintRow({ sprint, epic: NO_EPIC, axis, today })));
	}
	return { rows, hidden: countRows({ group: result, view }) - rows.length };
}
