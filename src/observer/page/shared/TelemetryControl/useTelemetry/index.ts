import { useCallback, useEffect, useRef, useState } from "react";
import fetchTelemetry from "@/observer/page/api/fetchTelemetry/index.js";
import recordTelemetryNotice from "@/observer/page/api/recordTelemetryNotice/index.js";
import setTelemetry from "@/observer/page/api/setTelemetry/index.js";
import type { ApiResult } from "@/observer/page/types/index.js";
import type { TelemetryView } from "@/observer/types/index.js";

/**
 * The control's state: the observer's telemetry view, read when the control mounts and again each
 * time the panel opens (reading never records the notice), plus the two writes. A write that
 * succeeds replaces the view with the one the observer returns; a refused one (409) shows the
 * observer's message and re-reads. `busy` is true while a write is in flight. A result that arrives
 * after unmount is dropped.
 */
export default function useTelemetry({ token, open }: { token: string; open: boolean }): {
	view: TelemetryView | null;
	busy: boolean;
	error: string | null;
	gotIt(): void;
	toggle(value: "on" | "off"): void;
} {
	const [view, setView] = useState<TelemetryView | null>(null);
	const [busy, setBusy] = useState(false);
	const [error, setError] = useState<string | null>(null);
	const live = useRef(true);

	const read = useCallback(async (): Promise<void> => {
		const result = await fetchTelemetry({ token });
		if (!live.current) return;
		if (result.ok) setView(result.data);
		else setError(result.message);
	}, [token]);

	useEffect(() => {
		live.current = true;
		void read();
		return () => {
			live.current = false;
		};
	}, [read]);

	useEffect(() => {
		if (!open) return;
		setError(null);
		void read();
	}, [open, read]);

	const write = async (call: () => Promise<ApiResult<TelemetryView>>): Promise<void> => {
		setBusy(true);
		setError(null);
		const result = await call();
		if (!live.current) return;
		if (result.ok) setView(result.data);
		else {
			setError(result.message);
			if (result.status === 409) await read();
		}
		setBusy(false);
	};

	return {
		view,
		busy,
		error,
		gotIt: () => void write(() => recordTelemetryNotice({ token })),
		toggle: (value) => void write(() => setTelemetry({ token, value })),
	};
}
