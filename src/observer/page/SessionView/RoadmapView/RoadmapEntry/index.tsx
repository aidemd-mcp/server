import type { RoadmapEntryModel } from "@/observer/page/types/index.js";
import PlanningRow from "@/observer/page/SessionView/PlanningRow/index.js";

/**
 * One line of a roadmap list, numbered by its rank: a task as a button that opens it in the drawer,
 * with its state on the card and its target and relation lists beneath (each relation slug a link-styled button that
 * opens that task); a link that names no task is a muted line with no click target.
 */
export default function RoadmapEntry({ entry, onOpen }: { entry: RoadmapEntryModel; onOpen(slug: string): void }) {
	if (entry.kind === "missing") {
		return (
			<li className="pl-item pl-muted" value={entry.rank}>
				{entry.text}
			</li>
		);
	}
	return (
		<PlanningRow row={entry.task} rank={entry.rank} state={entry.state} onOpen={onOpen}>
			{(entry.target !== null || entry.relations.length > 0) && <div className="pl-meta">
				{entry.target !== null && <span className="t2">{entry.target}</span>}
				{entry.relations.map((relation) => (
					<span key={relation.label} className="t2 pl-rel">
						{relation.label}
						{relation.slugs.map((slug) => (
							<button key={slug} type="button" className="av-linkbtn" onClick={() => onOpen(slug)}>
								{slug}
							</button>
						))}
					</span>
				))}
			</div>}
		</PlanningRow>
	);
}
