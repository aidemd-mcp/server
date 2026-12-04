import fs from "node:fs";
import path from "node:path";
import type { AgentKind, ToolCallKey } from "@/service/telemetry/types/index.js";
import resolveTelemetry from "@/util/runtimePaths/resolveTelemetry/index.js";
import processToken from "../processToken/index.js";

/** One line of a tally file: a counted tool call or the host agent kind, never anything else. */
export type TallyLine = { tool: ToolCallKey } | { agent: AgentKind };

/**
 * Appends one JSON line to this process's own file for the day,
 * `<tallyFolder>/<day>/<processToken>.jsonl`, making the day folder first.
 * Only this process ever writes the file and it is never read back here, so
 * concurrent servers cannot overwrite or double each other.
 *
 * Rejects when the folder or the file cannot be written; the caller decides
 * what a failed write means.
 */
export default async function appendLine({ day, line }: { day: string; line: TallyLine }): Promise<void> {
	const dayFolder = path.join(resolveTelemetry().tallyFolder, day);
	await fs.promises.mkdir(dayFolder, { recursive: true });
	await fs.promises.appendFile(path.join(dayFolder, `${processToken()}.jsonl`), `${JSON.stringify(line)}\n`);
}
