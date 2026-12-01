import { useState } from "react";
import type { BoardColumnId } from "@/types/index.js";
import type { BoardView, DrawerItem, PlanningViews, SessionModel, SessionTab } from "@/observer/page/types/index.js";
import BoardArea from "@/observer/page/SessionView/BoardArea/index.js";
import toggleColumn from "@/observer/page/SessionView/BoardPanel/toggleColumn/index.js";
import PlansTable from "@/observer/page/SessionView/PlansTable/index.js";
import ProjectInfo from "@/observer/page/SessionView/ProjectInfo/index.js";
import RecordView from "@/observer/page/SessionView/RecordView/index.js";
import SessionsPanel from "@/observer/page/SessionView/SessionsPanel/index.js";
import TreePanel from "@/observer/page/SessionView/TreePanel/index.js";
import useTreeView from "./useTreeView/index.js";

/**
 * The one tab panel of the session view: the selected tab's content under the strip, labelled by
 * that tab. The History tab (phone only) has no content here, since the history column is the
 * page's own region and the stylesheet swaps the two. The board tab is always the phone's, so it is
 * drawn `narrow`; the planning views' state comes from the session view, which holds it above every
 * tab. It holds the tree tab's filter, toggles
 * and folding and the board's expanded columns, so
 * they survive a switch to another tab and back (the handoff keeps them in the one viewer state).
 */
export default function TabPanel({
	tab,
	model,
	now,
	token,
	projectKey,
	routeSessionId,
	view,
	onView,
	statusAt,
	onOpen,
	views,
	today,
}: {
	tab: SessionTab;
	model: SessionModel;
	now: Date;
	token: string;
	projectKey: string;
	routeSessionId: string;
	/** The board tab's selected view, from the link. */
	view: BoardView;
	onView(view: BoardView): void;
	/** The project's latest status frame's `generatedAt`; null before the first frame. */
	statusAt: string | null;
	onOpen(item: DrawerItem): void;
	/** The planning views' state, held by the session view and handed on to the board tab. */
	views: PlanningViews;
	/** The viewer's local date, `YYYY-MM-DD`. */
	today: string;
}) {
	const [treeView, setTreeView] = useTreeView({ tree: model.tree });
	const [expanded, setExpanded] = useState<ReadonlySet<BoardColumnId>>(() => new Set());
	return (
		<div className="av-panel" role="tabpanel" id="session-panel" aria-labelledby={`tab-${tab}`}>
			{tab === "tree" && <TreePanel tree={model.tree} view={treeView} onChange={setTreeView} onOpen={onOpen} />}
			{tab === "plans" && <PlansTable rows={model.plans} onOpen={onOpen} />}
			{tab === "board" && (
				<BoardArea
					board={model.board}
					view={view}
					onView={onView}
					expanded={expanded}
					onToggle={(column) => setExpanded((previous) => toggleColumn({ expanded: previous, column }))}
					onOpen={onOpen}
					token={token}
					projectKey={projectKey}
					statusAt={statusAt}
					views={views}
					today={today}
					narrow
				/>
			)}
			{tab === "record" && <RecordView record={model.record} />}
			{tab === "sessions" && <ProjectInfo rootPath={model.header.rootPath} kanbanTag={model.header.kanbanTag} />}
			{tab === "sessions" && <SessionsPanel rows={model.sessions} now={now} token={token} projectKey={projectKey} routeSessionId={routeSessionId} />}
		</div>
	);
}
