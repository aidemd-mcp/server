import type { UsagePayload } from "@/service/telemetry/types/index.js";

/**
 * True when a day recorded nothing worth sending: no sessions and no tool calls.
 * Agent counts alone do not make a day non-empty (they are tallied once per server
 * process, with or without a call). Such a day is claimed without a ping (brief commitment 10d).
 */
export default function isEmptyDay(payload: UsagePayload<string | null>): boolean {
	return payload.sessions === 0 && Object.values(payload.toolCalls).every((count) => count === 0);
}
