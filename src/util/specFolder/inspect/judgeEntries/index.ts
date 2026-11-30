import SKIP_DIRS from "@/util/skipDirs/index.js";
import type { SubtreeEntry } from "@/util/listSubtree/index.js";
import type { Blocker } from "../../types/index.js";

const SKIP_NAMES: ReadonlySet<string> = new Set(SKIP_DIRS);

const EPHEMERAL_FILES: Readonly<Record<string, "plan" | "brief" | "todo">> = {
	"plan.aide": "plan",
	"brief.aide": "brief",
	"todo.aide": "todo",
};

const SPEC_NAMES: ReadonlySet<string> = new Set([".aide", "intent.aide"]);

/** The last path segment of a POSIX `rel`. */
function leafName(rel: string): string {
	return rel.slice(rel.lastIndexOf("/") + 1);
}

/** Why a file or folder entry blocks, by name alone; `undefined` when it is a clean folder. */
function judgeName(entry: SubtreeEntry, name: string): Blocker["why"] | undefined {
	if (entry.kind === "folder") {
		if (name.startsWith(".")) return "hidden-folder";
		if (SKIP_NAMES.has(name.toLowerCase())) return "build-or-dependency";
		return undefined;
	}
	if (SKIP_NAMES.has(name.toLowerCase())) return "build-or-dependency";
	return EPHEMERAL_FILES[name] ?? "not-a-spec";
}

/**
 * Judges a listing, in listing order, without opening anything: which entries stop a
 * folder from being only intent specs, and which files are intent specs. Links,
 * unreadable and untyped entries are named as such; hidden folders and any entry named
 * like a dependency or build folder (any letter case, file or folder) block, and nothing
 * below a blocked folder is repeated. Specs are the files named exactly `.aide` or
 * `intent.aide`; plans, briefs and todo lists are named for what they are and every
 * other file is `not-a-spec`. Pure: a verdict on names and kinds, never on content.
 */
export default function judgeEntries({ entries }: { entries: SubtreeEntry[] }): {
	blockers: Blocker[];
	specs: SubtreeEntry[];
} {
	const blockers: Blocker[] = [];
	const specs: SubtreeEntry[] = [];
	const blockedFolders: string[] = [];

	for (const entry of entries) {
		if (blockedFolders.some((folder) => entry.rel.startsWith(`${folder}/`))) continue;

		if (entry.kind === "link") {
			blockers.push({ path: entry.rel, why: "link" });
			continue;
		}
		if (entry.kind === "unreadable") {
			blockers.push({ path: entry.rel, why: "unreadable" });
			continue;
		}
		if (entry.kind === "other") {
			blockers.push({ path: entry.rel, why: "unknown-type" });
			continue;
		}

		const name = leafName(entry.rel);
		if (entry.kind === "file" && SPEC_NAMES.has(name)) {
			specs.push(entry);
			continue;
		}
		const why = judgeName(entry, name);
		if (why === undefined) continue;
		blockers.push({ path: entry.rel, why });
		if (entry.kind === "folder") blockedFolders.push(entry.rel);
	}

	return { blockers, specs };
}
