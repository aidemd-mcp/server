import { useEffect, useMemo, type MutableRefObject } from "react";
import type { AvailableRoadmap } from "@/types/index.js";
import type { AxisScroll, DrawerItem, RoadmapViewState } from "@/observer/page/types/index.js";
import keepKnown from "@/observer/page/SessionView/shared/keepKnown/index.js";
import NO_EPIC from "@/observer/page/SessionView/shared/noEpic/index.js";
import buildTimeline from "./buildTimeline/index.js";
import Controls from "./Controls/index.js";
import Timeline from "./Timeline/index.js";

/**
 * The Roadmap view, read-only: the controls, then the epics and sprints as a Jira-style timeline, or
 * `Nothing planned yet` when the read holds no epic, no sprint and no date. The model is built in a memo
 * over the read, the view state and today's date, so scrolling and re-renders that change none of
 * them do not rebuild it. An effect drops epic and sprint choices that left the read. A sprint's row or
 * bar, or its mark under the axis, opens its details through `onOpen`; an epic's toggle is held in the view state, above this view.
 */
export default function RoadmapView({
	result,
	view,
	today,
	narrow,
	onChange,
	scroll,
	onOpen,
}: {
	result: AvailableRoadmap;
	view: RoadmapViewState;
	today: string;
	narrow: boolean;
	onChange(next: RoadmapViewState): void;
	scroll: MutableRefObject<AxisScroll>;
	onOpen(item: DrawerItem): void;
}) {
	const model = useMemo(() => buildTimeline({ result, view, today }), [result, view, today]);
	const { options } = model;
	useEffect(() => {
		const epics = keepKnown({ chosen: view.epics, options: [...options.epics.map((epic) => epic.slug), ...(options.hasNoEpic ? [NO_EPIC] : [])] });
		const sprints = keepKnown({ chosen: view.sprints, options: options.sprints });
		if (epics.length !== view.epics.length || sprints.length !== view.sprints.length) onChange({ ...view, epics, sprints });
	}, [view, options, onChange]);
	const toggle = (key: string) => {
		const row = model.rows.find((candidate) => candidate.kind === "epic" && candidate.key === key);
		if (row?.kind === "epic") onChange({ ...view, toggled: { ...view.toggled, [key]: !row.open } });
	};

	return (
		<div className="rm">
			<Controls view={view} options={options} hidden={model.hidden} narrow={narrow} onChange={onChange} />
			{model.nothing ? (
				<p className="pl-muted" role="status">
					Nothing planned yet
				</p>
			) : (
				<Timeline model={model} narrow={narrow} scroll={scroll} onToggle={toggle} onOpen={onOpen} />
			)}
		</div>
	);
}
