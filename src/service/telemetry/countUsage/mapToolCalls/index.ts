import toolNames from "@/util/toolNames/index.js";

import type { ToolCallKey } from "../../types/index.js";

/**
 * Folds a raw tool tally into the payload's fixed keys: each registered tool
 * name keeps its count, and every other name (including a literal `unknown`)
 * is summed into `unknown`, so no unregistered name can become a key.
 */
export default function mapToolCalls(toolCalls: Record<string, number>): Record<ToolCallKey, number> {
	const mapped = Object.fromEntries([...toolNames, "unknown"].map((key) => [key, 0])) as Record<
		ToolCallKey,
		number
	>;
	const registered = new Set<string>(toolNames);
	for (const [name, count] of Object.entries(toolCalls)) {
		if (registered.has(name)) mapped[name as ToolCallKey] += count;
		else mapped.unknown += count;
	}
	return mapped;
}
