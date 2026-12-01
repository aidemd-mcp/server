import { useCallback, useEffect, useRef, useState } from "react";
import type { ApiResult, LiveRead } from "@/observer/page/types/index.js";

/** The shortest time between two starts of the same read while the key stays the same. */
const REFRESH_WINDOW_MS = 2000;

/** What the hook holds for the key it last opened. */
type Held<T> = { key: string; data: T | null; error: string | null; pending: boolean };

/**
 * Reads whatever `load` fetches when `key` first shows, then again each time `refreshAt` (the status
 * frame's `generatedAt`) moves, starting a read at most once every 2 000 ms: a frame inside the window
 * schedules one trailing read at the window's end. A null `key` reads nothing (`idle`). The last data
 * stays in the state during a re-read (`refreshing`) and after a failure (`error` carries it). An answer
 * for a key that is no longer current, or older than one already applied, is dropped, and a key change
 * or unmount cancels the pending read. `load` may change on every render; the latest one is used.
 */
export default function useLiveRead<T>({
	key,
	load,
	refreshAt,
}: {
	key: string | null;
	load: () => Promise<ApiResult<T>>;
	refreshAt: string | null;
}): LiveRead<T> {
	const [held, setHeld] = useState<Held<T> | null>(null);
	const generation = useRef(0);
	const startedSeq = useRef(0);
	const appliedSeq = useRef(0);
	const lastStart = useRef<number | null>(null);
	const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
	const seenAt = useRef<string | null>(refreshAt);
	const loadRef = useRef(load);
	loadRef.current = load;

	const start = useCallback(() => {
		if (key === null) return;
		const mine = generation.current;
		const seq = ++startedSeq.current;
		lastStart.current = Date.now();
		setHeld((prev) => (prev !== null && prev.key === key ? { ...prev, pending: true } : prev));
		void loadRef.current().then((response) => {
			if (mine !== generation.current || seq < appliedSeq.current) return;
			appliedSeq.current = seq;
			setHeld((prev) => {
				if (prev === null || prev.key !== key) return prev;
				return response.ok
					? { key, data: response.data, error: null, pending: false }
					: { key, data: prev.data, error: response.message, pending: false };
			});
		});
	}, [key]);

	const startRef = useRef(start);
	startRef.current = start;

	useEffect(() => {
		generation.current += 1;
		startedSeq.current = 0;
		appliedSeq.current = 0;
		lastStart.current = null;
		seenAt.current = refreshAt;
		if (key === null) {
			setHeld(null);
			return;
		}
		setHeld({ key, data: null, error: null, pending: true });
		startRef.current();
		return () => {
			generation.current += 1;
			if (timer.current !== null) clearTimeout(timer.current);
			timer.current = null;
		};
		// `refreshAt` only seeds the frame already seen when the key shows; later frames are the next effect's.
	}, [key]);

	useEffect(() => {
		if (key === null || refreshAt === seenAt.current) return;
		seenAt.current = refreshAt;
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
	}, [refreshAt]);

	if (key === null) return { state: "idle" };
	if (held === null || held.key !== key) return { state: "loading" };
	if (held.error !== null) return { state: "error", message: held.error, data: held.data };
	if (held.data === null) return { state: "loading" };
	return { state: "ready", data: held.data, refreshing: held.pending };
}
