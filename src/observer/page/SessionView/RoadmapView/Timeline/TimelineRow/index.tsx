import type { DrawerItem, TimelineAxis, TimelineRow as Row } from "@/observer/page/types/index.js";
import Icon from "@/observer/page/shared/Icon/index.js";

/** The row's status and dates as one line, for the title cell on a phone, where those columns are not drawn. */
function describeSecondLine(row: Row): string | null {
	const status = row.status;
	const when = row.undated ?? (row.start === null ? null : `${row.start} – ${row.end}`);
	const parts = [status, when].filter((part): part is string => part !== null);
	return parts.length === 0 ? null : parts.join(" · ");
}

/**
 * One row of the roadmap table. The title cell is the row header: an epic's `aria-expanded` toggle
 * (only when it has sprints to show) or a sprint's button named by its full label, with an unreadable
 * note's reason as text beside it. Start and End, or the words that replace both when nothing is
 * dated, then Status, then the bar on the axis. A sprint's bar is a second, pointer-only button doing
 * what the title button does; an epic's bar is not a control. On a phone Start, End and Status
 * are not columns: they are a second line of the title cell.
 */
export default function TimelineRow({
	row,
	axis,
	narrow,
	onToggle,
	onOpen,
}: {
	row: Row;
	axis: TimelineAxis;
	narrow: boolean;
	onToggle(key: string): void;
	onOpen(item: DrawerItem): void;
}) {
	const openSprint = row.kind === "sprint" ? () => onOpen({ kind: "sprint", name: row.name, epic: row.epic }) : undefined;
	const secondLine = narrow ? describeSecondLine(row) : null;
	const title =
		row.kind === "sprint" ? (
			<button type="button" className="rm-open" aria-label={row.label} onClick={openSprint}>
				<span className="rm-name">{row.name}</span>
				<span className="t2">{row.progress}</span>
			</button>
		) : row.canOpen ? (
			<button type="button" className="rm-open" aria-expanded={row.open} onClick={() => onToggle(row.key)}>
				<Icon name={row.open ? "chev-d" : "chev-r"} />
				<span className="rm-name">{row.title}</span>
				{row.progress !== null && <span className="t2">{row.progress}</span>}
			</button>
		) : (
			<span className="rm-open plain">
				<span className="rm-name">{row.title}</span>
				{row.progress !== null && <span className="t2">{row.progress}</span>}
			</span>
		);
	return (
		<tr className={`rm-row ${row.kind}`}>
			<th scope="row" className="rm-c1">
				<div className="rm-titlecell">
					{title}
					{row.reason !== null && <span className="t2 rm-reason">{row.reason}</span>}
				</div>
				{secondLine !== null && <div className="t2 rm-second">{secondLine}</div>}
			</th>
			{!narrow &&
				(row.undated !== null ? (
					<td className="rm-c2 rm-undated" colSpan={2}>
						{row.undated}
					</td>
				) : (
					<>
						<td className="rm-c2">{row.start}</td>
						<td className="rm-c3">{row.end}</td>
					</>
				))}
			{!narrow && <td className="rm-c4">{row.status}</td>}
			<td className="rm-axis">
				{row.bar !== null &&
					(row.kind === "sprint" ? (
						<button
							type="button"
							tabIndex={-1}
							aria-hidden="true"
							className={`rm-bar sprint ${row.bar.tone}`}
							style={{ left: row.bar.left, width: row.bar.width }}
							onClick={openSprint}
						/>
					) : (
						<span className={`rm-bar epic ${row.bar.tone}`} style={{ left: row.bar.left, width: row.bar.width }} aria-hidden="true" />
					))}
				<span className="rm-today" style={{ left: axis.todayLeft }} aria-hidden="true" />
			</td>
		</tr>
	);
}
