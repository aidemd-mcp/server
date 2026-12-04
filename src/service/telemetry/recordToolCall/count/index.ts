import type { ToolCallKey } from "@/service/telemetry/types/index.js";
import toolNames from "@/util/toolNames/index.js";
import format from "@/util/utcDate/format/index.js";
import appendLine from "../shared/appendLine/index.js";

const KNOWN_TOOLS: readonly string[] = toolNames;

/**
 * Adds one to a tool's count for today (UTC) in this process's tally file.
 * Only a name in the shared tool-name list is kept; any other text, which may
 * be the agent's own words, is counted as `unknown` so it never reaches disk.
 *
 * Never rejects: a busy or unreadable store loses this one count and nothing
 * else. Callers start it without awaiting it.
 */
export default async function count({ tool, now }: { tool: string; now?: Date }): Promise<void> {
	const key: ToolCallKey = KNOWN_TOOLS.includes(tool) ? (tool as ToolCallKey) : "unknown";
	try {
		await appendLine({ day: format({ at: now ?? new Date() }), line: { tool: key } });
	} catch {
		// A lost count costs one number in a daily total; a failed call costs the user's pipeline.
	}
}
