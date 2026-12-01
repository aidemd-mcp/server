import { useEffect, useRef } from "react";
import type { BacklogModel, BacklogViewState } from "@/observer/page/types/index.js";
import PlanningRow from "@/observer/page/SessionView/PlanningRow/index.js";
import keepKnown from "@/observer/page/SessionView/shared/keepKnown/index.js";
import buildEpicOptions from "./buildEpicOptions/index.js";
import Controls from "./Controls/index.js";

/**
 * The Backlog view, read-only: the controls (epic filter, sort, the hidden-rows line), then a section
 * per group (name, its badge, dates, goal, real task count) in the order the model gives them, each
 * task a button that opens it in the drawer with its folder label first among its badges; sprint
 * notes that could not be read are muted lines. An effect drops epic choices that left the read.
 * `focusSprint` scrolls the group of that sprint into view once, when the view first draws.
 */
export default function BacklogView({
	model,
	view,
	narrow,
	focusSprint,
	onChange,
	onOpen,
}: {
	model: BacklogModel;
	view: BacklogViewState;
	narrow: boolean;
	focusSprint: string | null;
	onChange(next: BacklogViewState): void;
	onOpen(slug: string): void;
}) {
	const root = useRef<HTMLDivElement>(null);
	const focused = useRef(false);
	const options = buildEpicOptions({ epicOptions: model.epicOptions });
	useEffect(() => {
		if (focused.current || focusSprint === null) return;
		focused.current = true;
		const groups = Array.from(root.current?.querySelectorAll("[data-sprint]") ?? []);
		groups.find((group) => group.getAttribute("data-sprint") === focusSprint)?.scrollIntoView?.({ block: "start" });
	}, [focusSprint]);
	useEffect(() => {
		const epics = keepKnown({ chosen: view.epics, options: options.map((option) => option.value) });
		if (epics.length !== view.epics.length) onChange({ ...view, epics });
	}, [view, options, onChange]);

	return (
		<div className="pl" ref={root}>
			<Controls view={view} options={options} hidden={model.hidden} narrow={narrow} onChange={onChange} />
			{model.groups.map((group) => (
				<section key={group.key} className="pl-group" aria-label={group.heading} data-sprint={group.sprint ?? undefined}>
					<div className="pl-h">
						<h3>{group.heading}</h3>
						{group.badge !== null && <span className={group.badge === "Active" ? "av-badge run" : "av-badge neutral"}>{group.badge}</span>}
						{group.dates !== null && <span className="t2">{group.dates}</span>}
						<span className="t2 count">{group.countLine}</span>
					</div>
					{group.goal !== null && <p className="t2 pl-goal">{group.goal}</p>}
					{group.rows.length > 0 && (
						<ul className="pl-list">
							{group.rows.map((item) => (
								<PlanningRow key={`${item.state}/${item.row.slug}`} row={item.row} state={item.state} onOpen={onOpen} />
							))}
						</ul>
					)}
				</section>
			))}
			{model.unreadable.map((line) => (
				<p key={line} className="pl-muted">
					{line}
				</p>
			))}
		</div>
	);
}
