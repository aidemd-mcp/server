import type { GovernedField } from "@/util/governedValue/types/index.js";
import type { SubtreeEntry } from "@/util/listSubtree/index.js";
import type { ModuleFolder } from "@/util/resolveModuleFolder/index.js";
import type { Blocker, SpecFile } from "@/util/specFolder/types/index.js";

/** One spec's planned corrections: the governed values it resets and the scope it rewrites. `file` is its path before the move; a `from` of a value not recorded is `not set`. */
export type FileChange = {
	file: string;
	resets: { field: GovernedField; from: string; to: string }[];
	scope: { from: string; to: string } | null;
};

/** One spec's planned bytes: `rel` inside the folder, the bytes now on disk and the bytes after the correction. */
export type FileEdit = {
	rel: string;
	original: Buffer;
	next: Buffer;
};

/** What the session record says about the old path: absent or unreadable are states, not failures; read carries every line that names it. */
export type SessionMentions =
	| { state: "absent" }
	| { state: "unreadable" }
	| { state: "read"; lines: { line: number; excerpt: string }[] };

/** Where a destination lands: its real place, whether it is only a letter-case rename of the source, and the missing folders above it, outermost first. */
export type ResolvedDestination = {
	kind: "ok";
	abs: string;
	rel: string;
	caseOnly: boolean;
	newFolders: string[];
};

/** Why a move was refused; nothing has moved for any of them. `blocked` names every blocker under its project-relative path. */
export type MoveRefusal =
	| { kind: "source"; folder: Exclude<ModuleFolder["kind"], "ok"> }
	| { kind: "blocked"; blockers: Blocker[] }
	| { kind: "no-spec" }
	| { kind: "cannot-correct"; file: string; detail: string }
	| { kind: "destination-outside" }
	| { kind: "destination-exists" }
	| { kind: "destination-inside" }
	| { kind: "destination-same" }
	| { kind: "destination-reserved" }
	| { kind: "destination-name" }
	| { kind: "destination-unreadable" }
	| { kind: "destination-under-file" }
	| { kind: "no-spec-above" }
	| { kind: "stale-confirm" };

/** Everything a move would do, read from the project and never written: paths are POSIX relative to the root, `code` is the digest the confirmed call must repeat. */
export type MovePlan = {
	root: string;
	from: string;
	to: string;
	fromAbs: string;
	toAbs: string;
	caseOnly: boolean;
	newFolders: string[];
	entries: SubtreeEntry[];
	specs: SpecFile[];
	changes: FileChange[];
	edits: FileEdit[];
	keptScopes: { file: string; scope: string }[];
	session: SessionMentions;
	code: string;
};

/** What a call to the tool ends as; `from` and `to` of `refused` and `failed` are the caller's words, and empty `leftovers` means the project is as it was. */
export type MoveResult =
	| { kind: "preview"; plan: MovePlan }
	| { kind: "moved"; plan: MovePlan; stagingLeft: string | null }
	| { kind: "refused"; from: string; to: string; refusal: MoveRefusal }
	| { kind: "failed"; from: string; to: string; error: string; leftovers: string[] };

/** One edited spec written to the staging folder: where it waits, the spec's path inside the module folder, the bytes it had before the move (kept for putting it back) and the bytes the move writes. */
export type StagedEdit = {
	rel: string;
	stagedAbs: string;
	original: Buffer;
	next: Buffer;
};
