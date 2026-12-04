import type {
	PhaseDurationBucket,
	PhasesPerSessionBucket,
	SessionLengthBucket,
} from "../../types/index.js";

/** One bucket: its key and the lowest value it holds (lower bound inclusive, upper bound the next edge's `from`, exclusive). */
type Edge<Key extends string> = { key: Key; from: number };

/**
 * Pins an edge list to its key union. An edge with a key outside the union, or
 * a union key with no edge, fails to compile, so the buckets cannot drift from
 * the payload's schema.
 */
function declareEdges<Key extends string>() {
	return <const List extends readonly Edge<Key>[]>(
		list: List & ([Key] extends [List[number]["key"]] ? unknown : never),
	): List => list;
}

/** Session length in minutes: [0,5) [5,15) [15,60) [60,180) [180,∞). */
export const SESSION_LENGTH = declareEdges<SessionLengthBucket>()([
	{ key: "<5m", from: 0 },
	{ key: "5-15m", from: 5 },
	{ key: "15-60m", from: 15 },
	{ key: "1-3h", from: 60 },
	{ key: "3h+", from: 180 },
]);

/** Phase runs started in one session: 0, 1-2, 3-5, 6-10, 11 or more. */
export const PHASES_PER_SESSION = declareEdges<PhasesPerSessionBucket>()([
	{ key: "0", from: 0 },
	{ key: "1-2", from: 1 },
	{ key: "3-5", from: 3 },
	{ key: "6-10", from: 6 },
	{ key: "11+", from: 11 },
]);

/** One timed phase run in minutes: [0,1) [1,5) [5,15) [15,60) [60,∞). */
export const PHASE_DURATION = declareEdges<PhaseDurationBucket>()([
	{ key: "<1m", from: 0 },
	{ key: "1-5m", from: 1 },
	{ key: "5-15m", from: 5 },
	{ key: "15-60m", from: 15 },
	{ key: "60m+", from: 60 },
]);
