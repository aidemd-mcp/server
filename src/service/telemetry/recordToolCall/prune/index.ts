import fs from "node:fs";
import path from "node:path";
import isDate from "@/util/utcDate/isDate/index.js";
import shift from "@/util/utcDate/shift/index.js";
import resolveTelemetry from "@/util/runtimePaths/resolveTelemetry/index.js";

/**
 * Removes the tally days that are done with: a day folder goes once it has
 * been handled (`<= lastHandledDay`) or has expired (earlier than the last 7
 * days before `today`). A day still inside the window and not yet handled is
 * never removed, today's folder is never removed, and entries whose name is
 * not a date are left alone. A removal that fails is skipped so the next
 * folder is still tried. Never rejects: a tally left behind is pruned on the
 * next pass.
 */
export default async function prune({
	today,
	lastHandledDay,
}: {
	today: string;
	lastHandledDay: string | null;
}): Promise<void> {
	try {
		const tallyFolder = resolveTelemetry().tallyFolder;
		const expiredBefore = shift({ day: today, days: -7 });
		const entries = await fs.promises.readdir(tallyFolder, { withFileTypes: true });

		for (const entry of entries) {
			if (!entry.isDirectory() || !isDate(entry.name) || entry.name >= today) continue;
			const handled = lastHandledDay !== null && entry.name <= lastHandledDay;
			if (!handled && entry.name >= expiredBefore) continue;

			await fs.promises
				.rm(path.join(tallyFolder, entry.name), { recursive: true, force: true })
				.catch(() => undefined);
		}
	} catch {
		// Pruning is housekeeping: a missing tally, a bad `today` or an unreadable folder costs nothing today.
	}
}
