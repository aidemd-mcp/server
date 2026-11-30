import type { BoardView } from "@/observer/page/types/index.js";

/** The views in switch order, with the word on each button. */
const VIEWS: { id: BoardView; label: string }[] = [
	{ id: "board", label: "Board" },
	{ id: "backlog", label: "Backlog" },
	{ id: "epics", label: "Epics" },
	{ id: "roadmap", label: "Roadmap" },
];

/**
 * The board toolbar's view switch: Board, Backlog, Epics and Roadmap as four buttons in one group
 * labelled "Board view", the selected one `aria-pressed`. Picking a button calls `onView(view)`.
 */
export default function ViewSwitch({ view, onView }: { view: BoardView; onView(view: BoardView): void }) {
	return (
		<div className="av-seg bv-switch" role="group" aria-label="Board view">
			{VIEWS.map((entry) => (
				<button key={entry.id} type="button" aria-pressed={view === entry.id} onClick={() => onView(entry.id)}>
					{entry.label}
				</button>
			))}
		</div>
	);
}
