import listProjectFolders from "@/util/runtimePaths/listProjectFolders/index.js";
import read from "@/service/observer/event/read/index.js";
import readArchive from "@/service/observer/event/readArchive/index.js";
import type { SessionLog } from "@/service/observer/event/types/index.js";

/**
 * Reads every session log of every project, live and archived, flattened into
 * one array. Live sessions come from the event module's `read()` (a project with
 * no live log is absent from it); archived ones from `readArchive` for every
 * project folder, so archive-only projects are reached. A session whose records
 * span a live and an archived log appears once per log; deduping is the
 * caller's. Reads only: never writes and never creates the app-data root.
 * Catches nothing: a reader's rejection propagates, because a day composed
 * from only some projects' logs would be partial.
 */
export default async function readSessionLogs(): Promise<SessionLog[]> {
	// 1. Every project's live sessions and every project folder, together.
	const [projects, folders] = await Promise.all([read(), listProjectFolders()]);

	// 2. Each folder's archive, in parallel.
	const archives = await Promise.all(folders.map(({ projectKey }) => readArchive({ projectKey })));

	// 3. Flatten live and archived sessions into one array.
	return [...projects.flatMap((project) => project.sessions), ...archives.flat()];
}
