import type { BoardToolbarModel } from "@/observer/page/types/index.js";

/**
 * The board's toolbar: the line that names the sprint, then the outline note and the count line.
 * An active sprint reads name (strong), dates and goal (`t2`). With no active sprint it says so and
 * offers the next planned sprint as a button that calls `onNext(name)`, or says none is planned.
 * Several sprints marked active read as a `role="status"` line. An old-layout board shows the
 * migrate hint as quiet text. When the caller gives no `onNext`, the next sprint is text only.
 */
export default function BoardToolbar({
	toolbar,
	countLine,
	note,
	onNext,
}: {
	toolbar: BoardToolbarModel;
	countLine: string;
	/** The outline explanation; the session view's wording when absent. */
	note?: string;
	onNext?(name: string): void;
}) {
	return (
		<>
			{toolbar.kind === "sprint" && (
				<div className="av-sprint">
					<strong className="sp-name">{toolbar.name}</strong>
					{toolbar.dates !== null && <span className="t2 sp-dates">{toolbar.dates}</span>}
					{toolbar.goal !== null && <span className="t2 sp-goal">{toolbar.goal}</span>}
				</div>
			)}
			{toolbar.kind === "none" && (
				<div className="av-sprint">
					<strong className="sp-name">No active sprint</strong>
					{toolbar.next === null && <span className="t2">No sprint planned</span>}
					{toolbar.next !== null && onNext === undefined && <span className="t2">{toolbar.next.label}</span>}
					{toolbar.next !== null && onNext !== undefined && (
						<button type="button" className="av-sprint-next" onClick={() => onNext(toolbar.next!.name)}>
							{toolbar.next.label}
						</button>
					)}
				</div>
			)}
			{toolbar.kind === "conflict" && (
				<div className="av-sprint conflict" role="status">
					<span>{toolbar.text}</span>
				</div>
			)}
			{toolbar.kind === "legacy" && (
				<div className="av-sprint">
					<span className="t2">{toolbar.hint}</span>
				</div>
			)}
			<div className="av-toolbar">
				<span className="t2">{note ?? "Tasks linked to this session are outlined."}</span>
				<span className="count">{countLine}</span>
			</div>
		</>
	);
}
