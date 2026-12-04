import type { RuntimeFacts, UsageCounts, UsagePayload } from "@/service/telemetry/types/index.js";

type BuildPayloadInput<Id extends string | null> = {
	day: string;
	installId: Id;
	runtime: RuntimeFacts;
	counts: UsageCounts;
};

/**
 * Builds the schema-1 usage payload: the envelope (schema, install id, day), the
 * runtime facts, then the counts, with keys in the order the contract lists them.
 * Each field is copied by name, so an extra property on `runtime` or `counts`
 * never reaches the payload. `installId` is `null` for the status preview before
 * an id exists. Always returns a new object.
 */
export default function buildPayload<Id extends string | null>({
	day,
	installId,
	runtime,
	counts,
}: BuildPayloadInput<Id>): UsagePayload<Id> {
	return {
		schema: 1,
		installId,
		day,
		aidemdVersion: runtime.aidemdVersion,
		launch: runtime.launch,
		os: runtime.os,
		node: runtime.node,
		sessions: counts.sessions,
		phases: counts.phases,
		qa: counts.qa,
		toolCalls: counts.toolCalls,
		agents: counts.agents,
		sessionLength: counts.sessionLength,
		phasesPerSession: counts.phasesPerSession,
		phaseDurations: counts.phaseDurations,
	};
}
