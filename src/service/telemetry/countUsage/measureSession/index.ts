import type { PhaseName, SessionEvents } from "../../types/index.js";
import pairPhaseRuns from "./pairPhaseRuns/index.js";

/** What one session contributes to the day's counts. */
export type SessionMeasure = {
	minutes: number;
	phaseRuns: Record<string, number>;
	qa: { passed: number; issues: number };
	timedRuns: { phase: PhaseName; minutes: number }[];
};

/**
 * Measures one session from its ordered events: its length from first to last
 * event, phase runs started by phase name, QA verdicts, and the timed runs.
 * Reads only kind, ts, phase, verdict and the phase-run join keys.
 */
export default function measureSession(session: SessionEvents): SessionMeasure {
	const { events } = session;
	const phaseRuns: Record<string, number> = {};
	const qa = { passed: 0, issues: 0 };

	for (const event of events) {
		if (event.kind === "phase_started") phaseRuns[event.phase] = (phaseRuns[event.phase] ?? 0) + 1;
		if (event.kind === "qa_verdict") qa[event.verdict] += 1;
	}

	const minutes =
		events.length === 0 ? 0 : (Date.parse(events[events.length - 1].ts) - Date.parse(events[0].ts)) / 60000;

	return { minutes, phaseRuns, qa, timedRuns: pairPhaseRuns(events) };
}
