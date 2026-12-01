import { useRef, useState } from "react";
import type { AxisScroll, BacklogViewState, PlanningViews, RoadmapViewState } from "@/observer/page/types/index.js";

const INITIAL_ROADMAP: RoadmapViewState = {
	hierarchy: "epics",
	toggled: {},
	epicStatuses: ["backlog", "in-progress"],
	sprintStatuses: ["planned", "active", "closed", "unknown"],
	epics: [],
	sprints: [],
	scale: "months",
};

const INITIAL_BACKLOG: BacklogViewState = { epics: [], sort: "created" };

/**
 * The Roadmap and Backlog views' state, held once by `SessionView` so it survives hiding the bottom
 * drawer, another tab, a re-read and opening details. Starts with epics collapsed, Done epics off,
 * every sprint status on, no epic or sprint chosen (all), Months, and the backlog sorted by
 * creation. The timeline's scroll position is a ref, written without a render. Nothing is stored
 * or put in the link.
 */
export default function usePlanningViews(): PlanningViews {
	const [roadmap, setRoadmap] = useState<RoadmapViewState>(INITIAL_ROADMAP);
	const [backlog, setBacklog] = useState<BacklogViewState>(INITIAL_BACKLOG);
	const scroll = useRef<AxisScroll>({ centre: null, top: 0 });
	return { roadmap, backlog, setRoadmap, setBacklog, scroll };
}
