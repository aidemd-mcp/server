import type { DayTally, PhaseName, SessionEvents, UsageCounts } from "../types/index.js";
import attributeSessions from "./attributeSessions/index.js";
import { PHASE_DURATION, PHASES_PER_SESSION, SESSION_LENGTH } from "./buckets/index.js";
import mapToolCalls from "./mapToolCalls/index.js";
import measureSession from "./measureSession/index.js";
import pickBucket from "./pickBucket/index.js";
import zeroCounts from "./zeroCounts/index.js";

/**
 * Adds up one finished day into the fixed counts of payload schema 1. Pure:
 * the day, its sessions, the tool tally and the closed phase list all come from
 * the caller, and no text from any record reaches the result.
 */
export default function countUsage({
	day,
	sessions,
	tally,
	phases,
}: {
	day: string;
	sessions: SessionEvents[];
	tally: DayTally;
	phases: readonly PhaseName[];
}): UsageCounts {
	// 1. Start from every key at zero.
	const counts = zeroCounts({ phases });

	// 2. Keep the sessions that started on the day, one per session id.
	const attributed = attributeSessions({ day, sessions });

	// 3. Measure each session and add it in.
	for (const session of attributed) {
		const measure = measureSession(session);
		counts.sessions += 1;
		counts.sessionLength[pickBucket({ value: measure.minutes, edges: SESSION_LENGTH })] += 1;

		let totalRuns = 0;
		for (const [phase, runs] of Object.entries(measure.phaseRuns)) {
			totalRuns += runs;
			if (phase in counts.phases) counts.phases[phase as PhaseName] += runs;
		}
		counts.phasesPerSession[pickBucket({ value: totalRuns, edges: PHASES_PER_SESSION })] += 1;

		counts.qa.passed += measure.qa.passed;
		counts.qa.issues += measure.qa.issues;

		for (const run of measure.timedRuns) {
			const durations = counts.phaseDurations[run.phase];
			if (durations) durations[pickBucket({ value: run.minutes, edges: PHASE_DURATION })] += 1;
		}
	}

	// 4. Tool calls fold into the registered names plus `unknown`.
	counts.toolCalls = mapToolCalls(tally.toolCalls);

	// 5. Agent kinds come from the tally; all three keys stay present.
	counts.agents = { ...counts.agents, ...tally.agents };

	return counts;
}
