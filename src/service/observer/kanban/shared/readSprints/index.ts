import { join } from "node:path";
import { readFile, readdir } from "node:fs/promises";
import isInsideFolder from "@/service/observer/kanban/shared/isInsideFolder/index.js";
import { SEGMENT_PATTERN } from "@/service/observer/kanban/shared/locateBoard/index.js";
import readFrontmatter from "@/service/observer/kanban/shared/readFrontmatter/index.js";
import type { SprintNote, SprintStatus } from "@/service/observer/kanban/types/index.js";

/** The extension every sprint note carries. */
const NOTE_EXTENSION = ".md";

/** The statuses a sprint note may carry. */
const SPRINT_STATUSES = ["planned", "active", "closed"] as const satisfies readonly SprintStatus[];

/** Reads a frontmatter value as a string; a YAML date becomes `YYYY-MM-DD`, anything else is absent. */
function toText(value: unknown): string | undefined {
	if (value instanceof Date) return value.toISOString().slice(0, 10);
	return typeof value === "string" && value !== "" ? value : undefined;
}

/** Reads one sprint note; a note that escapes the board, cannot be read or does not parse is unreadable, never dropped. */
async function readNote({ boardFolder, name }: { boardFolder: string; name: string }): Promise<SprintNote> {
	const path = join(boardFolder, "sprints", `${name}${NOTE_EXTENSION}`);
	if (!(await isInsideFolder({ folder: boardFolder, path }))) {
		return { state: "unreadable", name, reason: "note resolves outside the board" };
	}

	let markdown: string;
	try {
		markdown = await readFile(path, "utf-8");
	} catch (error) {
		return { state: "unreadable", name, reason: `cannot be read: ${(error as NodeJS.ErrnoException).code ?? "unknown"}` };
	}

	const read = readFrontmatter(markdown);
	if (read.state === "error") return { state: "unreadable", name, reason: read.reason };

	const goal = toText(read.data.goal);
	const start = toText(read.data.start);
	const end = toText(read.data.end);
	return {
		state: "readable",
		name,
		...(goal !== undefined ? { goal } : {}),
		...(start !== undefined ? { start } : {}),
		...(end !== undefined ? { end } : {}),
		status: SPRINT_STATUSES.find((candidate) => candidate === read.data.status) ?? "unknown",
	};
}

/**
 * Reads every sprint note in the board's `sprints/` folder, in name order. Only `.md` files whose
 * name is one safe segment are read; a note that cannot be read or parsed is `unreadable` with the
 * reason. A missing or unlistable folder is `[]`. Read-only; never throws.
 */
export default async function readSprints({ boardFolder }: { boardFolder: string }): Promise<SprintNote[]> {
	let entries;
	try {
		entries = await readdir(join(boardFolder, "sprints"), { withFileTypes: true });
	} catch {
		return [];
	}

	const names = entries
		.filter((entry) => (entry.isFile() || entry.isSymbolicLink()) && entry.name.endsWith(NOTE_EXTENSION))
		.map((entry) => entry.name.slice(0, -NOTE_EXTENSION.length))
		.filter((name) => SEGMENT_PATTERN.test(name))
		.sort((left, right) => left.localeCompare(right));

	return Promise.all(names.map((name) => readNote({ boardFolder, name })));
}
