import { useMemo, useState } from "react";
import type { BoardColumnId } from "@/types/index.js";
import Notice from "@/observer/page/shared/Notice/index.js";
import type { BoardModel, BoardView, DrawerItem, NoticeModel, PlanningState, PlanningViews } from "@/observer/page/types/index.js";
import BacklogView from "../BacklogView/index.js";
import buildBacklogModel from "../BacklogView/buildBacklogModel/index.js";
import BoardPanel from "../BoardPanel/index.js";
import EpicsView from "../EpicsView/index.js";
import buildEpicsModel from "../EpicsView/buildEpicsModel/index.js";
import RoadmapView from "../RoadmapView/index.js";
import buildPlanningNotice from "./buildPlanningNotice/index.js";
import usePlanningRead from "./usePlanningRead/index.js";
import ViewSwitch from "./ViewSwitch/index.js";

function PlanningNotice({ notice }: { notice: NoticeModel }) {
	const err = notice.tone === "err";
	return (
		<Notice tone={notice.tone} icon={notice.icon} iconSize="lg" heading={notice.heading} role={err ? "status" : undefined}>
			<p>{notice.text}</p>
			{notice.meta !== null && <p className="meta">{notice.meta}</p>}
		</Notice>
	);
}

/**
 * What the selected planning view draws for its read: a calm "Loading…" line, the view built from
 * its model, the read's own notice (unavailable), or, when a read failed
 * with nothing to show, the error notice. A failed re-read keeps the last data drawn. Only this
 * area is ever replaced; the board and the switch around it are not.
 */
function PlanningBody({
	view,
	planning,
	readAt,
	focusSprint,
	views,
	today,
	narrow,
	onOpen,
}: {
	view: Exclude<BoardView, "board">;
	planning: PlanningState;
	readAt: string;
	focusSprint: string | null;
	views: PlanningViews;
	today: string;
	narrow: boolean;
	onOpen(item: DrawerItem): void;
}) {
	const open = (slug: string) => onOpen({ kind: "task", slug });
	const data = planning.state === "ready" || planning.state === "error" ? planning.data : null;
	if (data === null) {
		if (planning.state === "error") return <PlanningNotice notice={{ tone: "err", icon: "cloud-off", heading: "Can't load this view right now", text: planning.message, meta: null }} />;
		return (
			<p className="pl-muted" role="status">
				Loading…
			</p>
		);
	}
	if (data.state !== "available") return <PlanningNotice notice={buildPlanningNotice({ result: data, readAt })} />;
	if (view === "backlog" && "groups" in data) return <BacklogView model={buildBacklogModel({ result: data, view: views.backlog })} view={views.backlog} narrow={narrow} focusSprint={focusSprint} onChange={views.setBacklog} onOpen={open} />;
	if (view === "epics" && "epics" in data) return <EpicsView model={buildEpicsModel({ result: data })} onOpen={open} />;
	if (view === "roadmap" && "rows" in data) return <RoadmapView result={data} view={views.roadmap} today={today} narrow={narrow} onChange={views.setRoadmap} scroll={views.scroll} onOpen={onOpen} />;
	return null;
}

/**
 * The board area, one component for the desktop drawer's Board panel and the phone's Board tab: the
 * view switch (Board, Backlog, Epics, Roadmap), then the selected view. The board is the unchanged
 * `BoardPanel`; a board that was never located is its one calm notice over the whole area, with no
 * switch. A planning view reads when opened and again as status frames arrive (`statusAt`), and its
 * loading, empty and failed states stay inside its own area, so the board and the switch never go.
 * The next-sprint control opens the Backlog and remembers which sprint it named (`focusSprint`), so
 * that group scrolls into view. Nothing here writes.
 */
export default function BoardArea({
	board,
	view,
	onView,
	expanded,
	onToggle,
	onOpen,
	token,
	projectKey,
	statusAt,
	views,
	today,
	narrow,
}: {
	board: BoardModel;
	view: BoardView;
	onView(view: BoardView): void;
	expanded: ReadonlySet<BoardColumnId>;
	onToggle(column: BoardColumnId): void;
	onOpen(item: DrawerItem): void;
	token: string;
	projectKey: string;
	/** The project's latest status frame's `generatedAt`; null before the first frame. */
	statusAt: string | null;
	/** The planning views' state, held by the session view: the Backlog and the Roadmap each take their half. */
	views: PlanningViews;
	/** The viewer's local date, `YYYY-MM-DD`. */
	today: string;
	/** Whether the area is drawn at phone width: false in the desktop drawer, true in the Board tab. */
	narrow: boolean;
}) {
	const [focusSprint, setFocusSprint] = useState<string | null>(null);
	const planning = usePlanningRead({ view, token, projectKey, statusAt });
	const outcome = planning.state === "ready" ? planning.data : planning.state === "error" ? planning.message : null;
	// The time the read last answered, for a notice's "last try" line.
	const readAt = useMemo(() => new Date().toISOString(), [outcome]);

	if (board.kind === "unavailable" && board.tone === "calm") {
		return <BoardPanel board={board} expanded={expanded} onToggle={onToggle} onOpen={onOpen} />;
	}
	const pick = (next: BoardView, sprint?: string) => {
		setFocusSprint(sprint ?? null);
		onView(next);
	};
	return (
		<>
			<ViewSwitch view={view} onView={pick} />
			{view === "board" ? (
				<BoardPanel board={board} expanded={expanded} onToggle={onToggle} onOpen={onOpen} onView={pick} />
			) : (
				<PlanningBody view={view} planning={planning} readAt={readAt} focusSprint={focusSprint} views={views} today={today} narrow={narrow} onOpen={onOpen} />
			)}
		</>
	);
}
