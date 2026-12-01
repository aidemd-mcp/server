import Icon from "@/observer/page/shared/Icon/index.js";
import type { PlanningTaskRow } from "@/observer/page/types/index.js";

/**
 * One task as a list item of a planning view: a button that opens the task in the drawer (title, slug
 * in mono, priority, epic, sprint and the reader's marks as text badges). An unreadable note shows an
 * `Unreadable` badge and the observer's reason on the slug. `state` is the task's folder label, shown
 * first among its badges.
 */
export default function PlanningRow({ row, state, onOpen }: { row: PlanningTaskRow; state?: string; onOpen(slug: string): void }) {
	return (
		<li className="pl-item">
			<button type="button" className="av-task pl-row" onClick={() => onOpen(row.slug)}>
				<span className="t-title">{row.title}</span>
				<span className="t-slug" title={row.unreadable ?? undefined}>
					{row.slug}
				</span>
				<span className="t-tags">
					{state !== undefined && <span className="av-badge neutral">{state}</span>}
					{row.unreadable !== null && (
						<span className="av-badge danger">
							<Icon name="error" />
							Unreadable
						</span>
					)}
					{row.priority !== null && <span className={`av-badge av-prio ${row.priority}`}>{row.priority}</span>}
					{row.epic !== null && <span className="av-badge neutral">{row.epic}</span>}
					{row.sprint !== null && <span className="av-badge neutral">{row.sprint}</span>}
					{row.chips.map((chip) => (
						<span key={chip} className="av-badge outline">
							{chip}
						</span>
					))}
				</span>
			</button>
		</li>
	);
}
