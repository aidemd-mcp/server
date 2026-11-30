import { useEffect, useRef } from "react";
import type { BacklogModel } from "@/observer/page/types/index.js";
import PlanningRow from "@/observer/page/SessionView/PlanningRow/index.js";

/**
 * The Backlog view, read-only: a section per sprint group (name, `Active` or `Planned`, dates, goal,
 * task count) then the unknown-sprint and unassigned groups, each task a button that opens it in the
 * drawer; sprint notes that could not be read are muted lines. `focusSprint` scrolls the group of that
 * sprint into view once, when the view first draws.
 */
export default function BacklogView({ model, focusSprint, onOpen }: { model: BacklogModel; focusSprint: string | null; onOpen(slug: string): void }) {
	const root = useRef<HTMLDivElement>(null);
	const focused = useRef(false);
	useEffect(() => {
		if (focused.current || focusSprint === null) return;
		focused.current = true;
		const groups = Array.from(root.current?.querySelectorAll("[data-sprint]") ?? []);
		groups.find((group) => group.getAttribute("data-sprint") === focusSprint)?.scrollIntoView?.({ block: "start" });
	}, [focusSprint]);

	return (
		<div className="pl" ref={root}>
			{model.groups.map((group) => (
				<section key={group.heading} className="pl-group" aria-label={group.heading} data-sprint={group.sprint ?? undefined}>
					<div className="pl-h">
						<h3>{group.heading}</h3>
						{group.badge !== null && <span className={group.badge === "Active" ? "av-badge run" : "av-badge neutral"}>{group.badge}</span>}
						{group.dates !== null && <span className="t2">{group.dates}</span>}
						<span className="t2 count">{group.countLine}</span>
					</div>
					{group.goal !== null && <p className="t2 pl-goal">{group.goal}</p>}
					{group.rows.length > 0 && (
						<ul className="pl-list">
							{group.rows.map((row) => (
								<PlanningRow key={row.slug} row={row} onOpen={onOpen} />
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
