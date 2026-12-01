import type { EpicsModel, PlanningItem } from "@/observer/page/types/index.js";
import PlanningRow from "@/observer/page/SessionView/PlanningRow/index.js";

const STATUS_BADGE = { Backlog: "av-badge neutral", "In Progress": "av-badge run", Done: "av-badge done" } as const;

function Tasks({ items, onOpen }: { items: PlanningItem[]; onOpen(slug: string): void }) {
	if (items.length === 0) return null;
	return (
		<ul className="pl-list">
			{items.map((item) => (
				<PlanningRow key={item.row.slug} row={item.row} state={item.state} onOpen={onOpen} />
			))}
		</ul>
	);
}

/**
 * The Epics view, read-only: a section per epic (title, derived status, a chip when the note's own
 * status was unknown, target, progress, goal) with its tasks, each a button that opens it in the
 * drawer with its folder label first among its badges. An epic note that could not be read keeps its
 * slug, its reason and its tasks. The tasks naming an epic that has no note follow in their own
 * section. With no epic at all the view says `No epics yet`.
 */
export default function EpicsView({ model, onOpen }: { model: EpicsModel; onOpen(slug: string): void }) {
	return (
		<div className="pl">
			{model.rows.length === 0 && <p className="pl-muted">No epics yet</p>}
			{model.rows.map((row) =>
				row.kind === "unreadable" ? (
					<section key={row.slug} className="pl-group" aria-label={row.slug}>
						<div className="pl-h">
							<h3>{row.slug}</h3>
							<span className="t2 count">{row.progress}</span>
						</div>
						<p className="pl-muted">{row.reason}</p>
						<Tasks items={row.items} onOpen={onOpen} />
					</section>
				) : (
					<section key={row.slug} className="pl-group" aria-label={row.title}>
						<div className="pl-h">
							<h3>{row.title}</h3>
							<span className={STATUS_BADGE[row.status]}>{row.status}</span>
							{row.noteChip !== null && <span className="av-badge outline">{row.noteChip}</span>}
							{row.target !== null && <span className="t2">{row.target}</span>}
							<span className="t2 count">{row.progress}</span>
						</div>
						{row.goal !== null && <p className="t2 pl-goal">{row.goal}</p>}
						<Tasks items={row.items} onOpen={onOpen} />
					</section>
				),
			)}
			{model.unknownEpic.length > 0 && (
				<section className="pl-group" aria-label="Tasks naming an unknown epic">
					<div className="pl-h">
						<h3>Tasks naming an unknown epic</h3>
					</div>
					<Tasks items={model.unknownEpic} onOpen={onOpen} />
				</section>
			)}
		</div>
	);
}
