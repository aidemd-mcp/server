import type { AgentKind } from "@/service/telemetry/types/index.js";

/**
 * Maps the connecting client's self-reported name to a coarse agent kind.
 * The name is the client's own words, so only the three-way kind is ever
 * kept: a lower-cased name containing `claude-code` is `claude-code`, one
 * containing `cursor` is `cursor`, anything else or missing is `other`.
 */
export default function classifyAgent(clientName: string | undefined): AgentKind {
	const name = (clientName ?? "").toLowerCase();
	if (name.includes("claude-code")) return "claude-code";
	if (name.includes("cursor")) return "cursor";
	return "other";
}
