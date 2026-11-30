import type { EpicsModel } from "@/observer/page/types/index.js";
import PlanningRow from "@/observer/page/SessionView/PlanningRow/index.js";

const STATUS_BADGE = { Open: "av-badge run", Done: "av-badge done", "Unknown status": "av-badge warn" } as const;

/**
 * The Epics view, read-only: a section per epic (title, status, target, progress, goal); an epic note
 * that could not be read is a muted line with its reason. The tasks naming an epic that has no note
 * follow in their own section, each a button that opens it in the drawer.
 */
export default function EpicsView({ model, onOpen }: { model: EpicsModel; onOpen(slug: string): void }) {
	return (
		<div className="pl">
			{model.rows.map((row) =>
				row.kind === "unreadable" ? (
					<p key={row.slug} className="pl-muted">
						{row.slug}: {row.reason}
					</p>
				) : (
					<section key={row.slug} className="pl-group" aria-label={row.title}>
						<div className="pl-h">
							<h3>{row.title}</h3>
							<span className={STATUS_BADGE[row.status]}>{row.status}</span>
							{row.target !== null && <span className="t2">{row.target}</span>}
							<span className="t2 count">{row.progress}</span>
						</div>
						{row.goal !== null && <p className="t2 pl-goal">{row.goal}</p>}
					</section>
				),
			)}
			{model.unknownEpic.length > 0 && (
				<section className="pl-group" aria-label="Tasks naming an unknown epic">
					<div className="pl-h">
						<h3>Tasks naming an unknown epic</h3>
					</div>
					<ul className="pl-list">
						{model.unknownEpic.map((row) => (
							<PlanningRow key={row.slug} row={row} onOpen={onOpen} />
						))}
					</ul>
				</section>
			)}
		</div>
	);
}
