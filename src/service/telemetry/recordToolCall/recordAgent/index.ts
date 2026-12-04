import format from "@/util/utcDate/format/index.js";
import appendLine from "../shared/appendLine/index.js";
import classifyAgent from "./classifyAgent/index.js";

/**
 * Appends this process's host agent kind (`claude-code`, `cursor` or `other`)
 * to today's (UTC) tally file. The raw client name never reaches disk.
 *
 * Does not dedupe: the server calls it once per process, after the client
 * has identified itself. Never rejects: a busy or unreadable store loses
 * this one line and nothing else.
 */
export default async function recordAgent({
	clientName,
	now,
}: {
	clientName: string | undefined;
	now?: Date;
}): Promise<void> {
	try {
		await appendLine({ day: format({ at: now ?? new Date() }), line: { agent: classifyAgent(clientName) } });
	} catch {
		// A lost agent line costs one session in a daily total; a failed call costs the user's pipeline.
	}
}
