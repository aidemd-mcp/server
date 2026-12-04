import toolNames from "@/util/toolNames/index.js";

import type {
	PhaseDurationBucket,
	PhaseName,
	PhasesPerSessionBucket,
	SessionLengthBucket,
	UsageCounts,
} from "../../types/index.js";
import { PHASE_DURATION, PHASES_PER_SESSION, SESSION_LENGTH } from "../buckets/index.js";

/** One zeroed record over a list of keys. */
function zeroed<Key extends string>(keys: readonly Key[]): Record<Key, number> {
	return Object.fromEntries(keys.map((key) => [key, 0])) as Record<Key, number>;
}

/**
 * Every key of `UsageCounts` at 0: each handed phase (in `phases` and, with all
 * five duration buckets, in `phaseDurations`), both QA keys, every tool name
 * plus `unknown`, all three agent kinds and every bucket key.
 */
export default function zeroCounts({ phases }: { phases: readonly PhaseName[] }): UsageCounts {
	const durationKeys: readonly PhaseDurationBucket[] = PHASE_DURATION.map((edge) => edge.key);
	return {
		sessions: 0,
		phases: zeroed(phases),
		qa: { passed: 0, issues: 0 },
		toolCalls: zeroed([...toolNames, "unknown"] as const),
		agents: { "claude-code": 0, cursor: 0, other: 0 },
		sessionLength: zeroed<SessionLengthBucket>(SESSION_LENGTH.map((edge) => edge.key)),
		phasesPerSession: zeroed<PhasesPerSessionBucket>(PHASES_PER_SESSION.map((edge) => edge.key)),
		phaseDurations: Object.fromEntries(
			phases.map((phase) => [phase, zeroed(durationKeys)]),
		) as UsageCounts["phaseDurations"],
	};
}
