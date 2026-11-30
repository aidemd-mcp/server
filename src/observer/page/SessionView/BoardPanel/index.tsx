import type { BoardColumnId } from "@/types/index.js";
import Notice from "@/observer/page/shared/Notice/index.js";
import type { BoardModel, BoardView, DrawerItem } from "@/observer/page/types/index.js";
import BoardColumn from "./BoardColumn/index.js";
import BoardToolbar from "./BoardToolbar/index.js";

/**
 * The Board tab: a toolbar (the sprint line, the outline note and the count line) over the columns
 * the board carries (four in the sprint layout, even with no active sprint, five in the old one), or
 * the one notice that says why there is no board. A failed board shows its reason here only (`role=status`),
 * a board that was never located a calm notice. Which columns show every task is the caller's
 * (`expanded`, `onToggle`), so it survives a trip to another tab.
 */
export default function BoardPanel({
	board,
	expanded,
	onToggle,
	onOpen,
	note,
	linkedLabel,
	onView,
}: {
	board: BoardModel;
	expanded: ReadonlySet<BoardColumnId>;
	onToggle(column: BoardColumnId): void;
	onOpen(item: DrawerItem): void;
	/** The toolbar's explanation of the outline; the session view's wording when absent. */
	note?: string;
	/** The outlined cards' badge word; `This session` when absent. */
	linkedLabel?: string;
	/** Opens another board view; the next-sprint control calls it with `backlog` and the sprint's name. Without it that control is text. */
	onView?(view: BoardView, focusSprint?: string): void;
}) {
	if (board.kind === "unavailable") {
		const err = board.tone === "err";
		return (
			<Notice tone={board.tone} icon={err ? "cloud-off" : "folder-off"} iconSize="lg" heading={board.heading} role={err ? "status" : undefined}>
				<p>{board.text}</p>
				{board.meta !== null && <p className="meta">{board.meta}</p>}
			</Notice>
		);
	}

	return (
		<>
			<BoardToolbar toolbar={board.toolbar} countLine={board.countLine} note={note} onNext={onView === undefined ? undefined : (name) => onView("backlog", name)} />
			<div className="av-board">
				{board.columns.map((column) => (
					<BoardColumn
						key={column.id}
						column={column}
						expanded={expanded.has(column.id)}
						onToggle={() => onToggle(column.id)}
						linkedLabel={linkedLabel}
						onOpen={(slug) => onOpen({ kind: "task", slug })}
					/>
				))}
			</div>
		</>
	);
}
