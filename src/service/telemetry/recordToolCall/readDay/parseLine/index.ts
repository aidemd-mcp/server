import type { AgentKind } from "@/service/telemetry/types/index.js";

/** One accepted tally line: a counted tool name (as written) or a host agent kind. */
export type ParsedLine = { tool: string } | { agent: AgentKind };

const AGENT_KINDS: readonly string[] = ["claude-code", "cursor", "other"];

/**
 * Reads one raw line of a tally file. A line that is not JSON, not a plain
 * object, or does not carry exactly one `tool` string or exactly one `agent`
 * of a known kind is rejected with `null`, so a torn or foreign line costs
 * one count and never the rest of the file.
 */
export default function parseLine(raw: string): ParsedLine | null {
	let value: unknown;
	try {
		value = JSON.parse(raw);
	} catch {
		return null;
	}

	if (typeof value !== "object" || value === null || Array.isArray(value)) return null;

	const keys = Object.keys(value);
	if (keys.length !== 1) return null;

	const entry = value as Record<string, unknown>;
	if (keys[0] === "tool" && typeof entry.tool === "string") return { tool: entry.tool };
	if (keys[0] === "agent" && typeof entry.agent === "string" && AGENT_KINDS.includes(entry.agent)) {
		return { agent: entry.agent as AgentKind };
	}
	return null;
}
