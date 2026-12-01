import type { BoardTask, TaskFolderId } from "@/service/observer/kanban/types/index.js";

/** The priorities a task note may carry. */
const PRIORITIES = ["p0", "p1", "p2", "p3"] as const;

/** A task with no priority is treated as p2 (brain kanban guide). */
const DEFAULT_PRIORITY = "p2";

/** Coerces the frontmatter `tags` value to strings: a list keeps its strings, one string becomes one tag. */
function toTags(value: unknown): string[] {
	if (Array.isArray(value)) return value.filter((entry): entry is string => typeof entry === "string");
	if (typeof value === "string") return [value.replace(/^#/, "")];
	return [];
}

/** Renders a frontmatter timestamp (`updated`, `created`) as a string; YAML may have parsed it into a Date. */
function toTimestamp(value: unknown): string | undefined {
	if (value instanceof Date) return value.toISOString().slice(0, 19);
	if (typeof value === "string") return value;
	return undefined;
}

/** Reads a frontmatter value as a non-empty string; undefined for anything else. */
function toNonEmptyString(value: unknown): string | undefined {
	return typeof value === "string" && value !== "" ? value : undefined;
}

/** Coerces a frontmatter slug list: a list keeps its non-empty strings, one string becomes one item; undefined when nothing is left. */
function toSlugList(value: unknown): string[] | undefined {
	const entries = Array.isArray(value) ? value : [value];
	const slugs = entries.filter((entry): entry is string => typeof entry === "string" && entry !== "");
	return slugs.length > 0 ? slugs : undefined;
}

/** Renders the frontmatter `target` as a string; a YAML date becomes `YYYY-MM-DD`. */
function toTarget(value: unknown): string | undefined {
	if (value instanceof Date) return value.toISOString().slice(0, 10);
	return toNonEmptyString(value);
}

/**
 * Builds the readable task from a parsed frontmatter mapping and the note's body: the title is the
 * first `# ` heading of the body, else the slug; a missing or unknown priority falls back to p2; the
 * other fields take the coercions above and are left out when empty. Never throws.
 */
export default function buildBoardTask({
	slug,
	column,
	data,
	body,
	inSession,
}: {
	slug: string;
	column: TaskFolderId;
	data: Record<string, unknown>;
	body: string;
	inSession: boolean;
}): BoardTask {
	const heading = body.split(/\r?\n/).find((line) => line.startsWith("# "));
	const priority = PRIORITIES.find((candidate) => candidate === data.priority) ?? DEFAULT_PRIORITY;
	const updated = toTimestamp(data.updated);
	const created = toTimestamp(data.created);
	const sprint = toNonEmptyString(data.sprint);
	const epic = toNonEmptyString(data.epic);
	const blockedBy = toSlugList(data["blocked-by"]);
	const related = toSlugList(data.related);
	const target = toTarget(data.target);

	return {
		state: "readable",
		slug,
		column,
		title: heading ? heading.slice(2).trim() : slug,
		priority,
		...(typeof data.type === "string" && data.type !== "" ? { type: data.type } : {}),
		tags: toTags(data.tags),
		...(updated !== undefined ? { updated } : {}),
		...(created !== undefined ? { created } : {}),
		inSession,
		...(sprint !== undefined ? { sprint } : {}),
		...(epic !== undefined ? { epic } : {}),
		...(blockedBy !== undefined ? { blockedBy } : {}),
		...(related !== undefined ? { related } : {}),
		...(target !== undefined ? { target } : {}),
	};
}
