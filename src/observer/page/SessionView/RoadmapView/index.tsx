import type { PlanningTaskRow, RoadmapEntryModel, RoadmapModel } from "@/observer/page/types/index.js";
import PlanningRow from "@/observer/page/SessionView/PlanningRow/index.js";
import RoadmapEntry from "./RoadmapEntry/index.js";

function Ranked({ entries, onOpen }: { entries: RoadmapEntryModel[]; onOpen(slug: string): void }) {
	if (entries.length === 0) return null;
	return (
		<ol className="pl-list">
			{entries.map((entry) => (
				<RoadmapEntry key={`${entry.rank}-${entry.kind === "missing" ? entry.slug : entry.task.slug}`} entry={entry} onOpen={onOpen} />
			))}
		</ol>
	);
}

function Unranked({ rows, onOpen }: { rows: PlanningTaskRow[]; onOpen(slug: string): void }) {
	if (rows.length === 0) return null;
	return (
		<>
			<h4 className="pl-sub">Unranked</h4>
			<ul className="pl-list">
				{rows.map((row) => (
					<PlanningRow key={row.slug} row={row} onOpen={onOpen} />
				))}
			</ul>
		</>
	);
}

/**
 * The Roadmap view, read-only: a section per epic in the roadmap's order (title, progress, target,
 * `Not ranked` when the roadmap leaves the epic out), its ranked entries as a numbered list, then its
 * unranked tasks; then the Unplanned section the same way. Every task is a button that opens it in the drawer.
 */
export default function RoadmapView({ model, onOpen }: { model: RoadmapModel; onOpen(slug: string): void }) {
	return (
		<div className="pl">
			{model.sections.map((section) => (
				<section key={section.slug} className="pl-group" aria-label={section.heading}>
					<div className="pl-h">
						<h3>{section.heading}</h3>
						{section.badge !== null && <span className="av-badge outline">{section.badge}</span>}
						{section.target !== null && <span className="t2">{section.target}</span>}
						{section.progress !== null && <span className="t2 count">{section.progress}</span>}
					</div>
					<Ranked entries={section.entries} onOpen={onOpen} />
					<Unranked rows={section.unranked} onOpen={onOpen} />
				</section>
			))}
			{(model.unplanned.length > 0 || model.unrankedUnplanned.length > 0) && (
				<section className="pl-group" aria-label="Unplanned">
					<div className="pl-h">
						<h3>Unplanned</h3>
					</div>
					<Ranked entries={model.unplanned} onOpen={onOpen} />
					<Unranked rows={model.unrankedUnplanned} onOpen={onOpen} />
				</section>
			)}
		</div>
	);
}
