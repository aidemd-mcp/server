import type { ReactNode } from "react";
import Icon from "@/observer/page/shared/Icon/index.js";
import type { PlanningTaskRow } from "@/observer/page/types/index.js";

/**
 * One task as a list item of a planning view: a button that opens the task in the drawer (title, slug
 * in mono, priority, epic and the reader's marks as text badges). An unreadable note shows an
 * `Unreadable` badge and the observer's reason on the slug. `rank` numbers the item inside an `<ol>`;
 * `state` is the task's folder label, shown first among its badges; `children` follow the button inside
 * the same item (a roadmap line's target and relations).
 */
export default function PlanningRow({ row, rank, state, onOpen, children }: { row: PlanningTaskRow; rank?: number; state?: string; onOpen(slug: string): void; children?: ReactNode }) {
	return (
		<li className="pl-item" value={rank}>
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
					{row.chips.map((chip) => (
						<span key={chip} className="av-badge outline">
							{chip}
						</span>
					))}
				</span>
			</button>
			{children}
		</li>
	);
}
