import fs from "node:fs";
import path from "node:path";
import type { DayTally } from "@/service/telemetry/types/index.js";
import isDate from "@/util/utcDate/isDate/index.js";
import resolveTelemetry from "@/util/runtimePaths/resolveTelemetry/index.js";
import parseLine from "./parseLine/index.js";

/**
 * Sums one day's tally across every process's file: the only reader of the
 * tally. A `day` that is not a real date, a missing day folder or an
 * unreadable file contribute nothing, and a malformed line is skipped on its
 * own. Never writes. Tool names come back as written; mapping them onto the
 * closed list is the caller's job.
 */
export default async function readDay({ day }: { day: string }): Promise<DayTally> {
	const toolCalls = new Map<string, number>();
	const agents: DayTally["agents"] = { "claude-code": 0, cursor: 0, other: 0 };
	const tally = () => ({ toolCalls: Object.fromEntries(toolCalls), agents });

	if (!isDate(day)) return tally();

	const dayFolder = path.join(resolveTelemetry().tallyFolder, day);
	const names = await fs.promises.readdir(dayFolder).catch(() => []);

	for (const name of names.filter((entry) => entry.endsWith(".jsonl"))) {
		const text = await fs.promises.readFile(path.join(dayFolder, name), "utf8").catch(() => "");
		for (const raw of text.split("\n")) {
			const line = parseLine(raw);
			if (line === null) continue;
			if ("tool" in line) toolCalls.set(line.tool, (toolCalls.get(line.tool) ?? 0) + 1);
			else agents[line.agent] += 1;
		}
	}

	return tally();
}
