import type { ObserverEvent } from "@/types/index.js";

import type { PhaseName } from "../../../types/index.js";

/**
 * The timed phase runs of one session, in finish order. A `phase_started`
 * opens a run keyed by pipeline (absent on old v1 events: its own key), phase
 * and module; a `phase_finished` closes the earliest open run with the same
 * key. A finish with no open start is ignored and an unclosed start yields
 * nothing. The module is only a join key and is never returned.
 */
export default function pairPhaseRuns(events: ObserverEvent[]): { phase: PhaseName; minutes: number }[] {
	const open = new Map<string, number[]>();
	const runs: { phase: PhaseName; minutes: number }[] = [];

	for (const event of events) {
		if (event.kind !== "phase_started" && event.kind !== "phase_finished") continue;
		const key = JSON.stringify([event.pipeline ?? null, event.phase, event.module]);
		const at = Date.parse(event.ts);

		if (event.kind === "phase_started") {
			open.set(key, [...(open.get(key) ?? []), at]);
			continue;
		}
		const starts = open.get(key);
		if (!starts || starts.length === 0) continue;
		const startedAt = starts.shift() as number;
		runs.push({ phase: event.phase, minutes: (at - startedAt) / 60000 });
	}
	return runs;
}
