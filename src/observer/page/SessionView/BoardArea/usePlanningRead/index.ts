import { useCallback, useEffect, useRef, useState } from "react";
import type { BoardView, PlanningData, PlanningState } from "@/observer/page/types/index.js";
import loadPlanning from "./loadPlanning/index.js";

/** The shortest time between two starts of the same read while the view stays open. */
const REFRESH_WINDOW_MS = 2000;

/** What the hook holds for the view it last opened. */
type Held = { view: BoardView; data: PlanningData | null; error: string | null; pending: boolean };

/**
 * Reads the selected planning view (backlog, epics or roadmap) when it opens, then again each time
 * `statusAt` (the status frame's `generatedAt`) moves, starting a read at most once every 2 000 ms:
 * a frame inside the window schedules one trailing read at the window's end. The last data stays in
 * the state during a re-read (`refreshing`) and after a failure (`error` carries it). The board
 * reads nothing (`idle`). An answer for a view that is no longer selected, or older than one already
 * applied, is dropped, and switching away or unmounting cancels the pending read.
 */
export default function usePlanningRead({
	view,
	token,
	projectKey,
	statusAt,
}: {
	view: BoardView;
	token: string;
	projectKey: string;
	statusAt: string | null;
}): PlanningState {
	const [held, setHeld] = useState<Held | null>(null);
	const generation = useRef(0);
	const startedSeq = useRef(0);
	const appliedSeq = useRef(0);
	const lastStart = useRef<number | null>(null);
	const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
	const seenAt = useRef<string | null>(statusAt);

	const start = useCallback(() => {
		const mine = generation.current;
		const seq = ++startedSeq.current;
		lastStart.current = Date.now();
		setHeld((prev) => (prev !== null && prev.view === view ? { ...prev, pending: true } : prev));
		void loadPlanning({ view, token, projectKey }).then((response) => {
			if (mine !== generation.current || seq < appliedSeq.current) return;
			appliedSeq.current = seq;
			setHeld((prev) => {
				if (prev === null || prev.view !== view) return prev;
				return response.ok
					? { view, data: response.data, error: null, pending: false }
					: { view, data: prev.data, error: response.message, pending: false };
			});
		});
	}, [view, token, projectKey]);

	const startRef = useRef(start);
	startRef.current = start;

	useEffect(() => {
		generation.current += 1;
		startedSeq.current = 0;
		appliedSeq.current = 0;
		lastStart.current = null;
		seenAt.current = statusAt;
		if (view === "board") {
			setHeld(null);
			return;
		}
		setHeld({ view, data: null, error: null, pending: true });
		startRef.current();
		return () => {
			generation.current += 1;
			if (timer.current !== null) clearTimeout(timer.current);
			timer.current = null;
		};
		// `statusAt` only seeds the frame already seen when the view opens; later frames are the next effect's.
	}, [view, token, projectKey]);

	useEffect(() => {
		if (view === "board" || statusAt === seenAt.current) return;
		seenAt.current = statusAt;
		if (timer.current !== null) return;
		const elapsed = lastStart.current === null ? REFRESH_WINDOW_MS : Date.now() - lastStart.current;
		if (elapsed >= REFRESH_WINDOW_MS) {
			startRef.current();
			return;
		}
		timer.current = setTimeout(() => {
			timer.current = null;
			startRef.current();
		}, REFRESH_WINDOW_MS - elapsed);
	}, [statusAt]);

	if (view === "board") return { state: "idle" };
	if (held === null || held.view !== view) return { state: "loading" };
	if (held.error !== null) return { state: "error", message: held.error, data: held.data };
	if (held.data === null) return { state: "loading" };
	return { state: "ready", data: held.data, refreshing: held.pending };
}
