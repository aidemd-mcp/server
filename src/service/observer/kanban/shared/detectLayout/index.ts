import { join } from "node:path";
import { stat } from "node:fs/promises";
import type { BoardLayout } from "@/service/observer/kanban/types/index.js";

/**
 * Detects which layout a board folder uses: `sprint` when it has a `sprints/` folder, else `legacy`.
 * Any filesystem error counts as legacy, so an old or unreadable board keeps reading as it always did.
 * Never throws.
 */
export default async function detectLayout({ boardFolder }: { boardFolder: string }): Promise<BoardLayout> {
	try {
		return (await stat(join(boardFolder, "sprints"))).isDirectory() ? "sprint" : "legacy";
	} catch {
		return "legacy";
	}
}
