import { join } from "node:path";
import { readFile, readdir } from "node:fs/promises";
import isInsideFolder from "@/service/observer/kanban/shared/isInsideFolder/index.js";
import { SEGMENT_PATTERN } from "@/service/observer/kanban/shared/locateBoard/index.js";
import readFrontmatter from "@/service/observer/kanban/shared/readFrontmatter/index.js";
import type { EpicNote, EpicStatus } from "@/service/observer/kanban/types/index.js";

/** The extension every epic note carries. */
const NOTE_EXTENSION = ".md";

/** The statuses an epic note may carry. */
const EPIC_STATUSES = ["open", "done"] as const satisfies readonly EpicStatus[];

/** Reads a frontmatter value as a string; a YAML date becomes `YYYY-MM-DD`, anything else is absent. */
function toText(value: unknown): string | undefined {
	if (value instanceof Date) return value.toISOString().slice(0, 10);
	return typeof value === "string" && value !== "" ? value : undefined;
}

/** Reads one epic note; a note that escapes the board, cannot be read or does not parse is unreadable, never dropped. */
async function readNote({ boardFolder, slug }: { boardFolder: string; slug: string }): Promise<EpicNote> {
	const path = join(boardFolder, "epics", `${slug}${NOTE_EXTENSION}`);
	if (!(await isInsideFolder({ folder: boardFolder, path }))) {
		return { state: "unreadable", slug, reason: "note resolves outside the board" };
	}

	let markdown: string;
	try {
		markdown = await readFile(path, "utf-8");
	} catch (error) {
		return { state: "unreadable", slug, reason: `cannot be read: ${(error as NodeJS.ErrnoException).code ?? "unknown"}` };
	}

	const read = readFrontmatter(markdown);
	if (read.state === "error") return { state: "unreadable", slug, reason: read.reason };

	const goal = toText(read.data.goal);
	const target = toText(read.data.target);
	return {
		state: "readable",
		slug,
		title: toText(read.data.title) ?? slug,
		...(goal !== undefined ? { goal } : {}),
		...(target !== undefined ? { target } : {}),
		status: EPIC_STATUSES.find((candidate) => candidate === read.data.status) ?? "unknown",
	};
}

/**
 * Reads every epic note in the board's `epics/` folder, in slug order. Only `.md` files whose name is
 * one safe segment are read; a note that cannot be read or parsed is `unreadable` with the reason.
 * A missing or unlistable folder is `[]`. Read-only; never throws.
 */
export default async function readEpicNotes({ boardFolder }: { boardFolder: string }): Promise<EpicNote[]> {
	let entries;
	try {
		entries = await readdir(join(boardFolder, "epics"), { withFileTypes: true });
	} catch {
		return [];
	}

	const slugs = entries
		.filter((entry) => (entry.isFile() || entry.isSymbolicLink()) && entry.name.endsWith(NOTE_EXTENSION))
		.map((entry) => entry.name.slice(0, -NOTE_EXTENSION.length))
		.filter((slug) => SEGMENT_PATTERN.test(slug))
		.sort((left, right) => left.localeCompare(right));

	return Promise.all(slugs.map((slug) => readNote({ boardFolder, slug })));
}
