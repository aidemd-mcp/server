import type { SubtreeEntry } from "@/util/listSubtree/index.js";
import type { ModuleFolder } from "@/util/resolveModuleFolder/index.js";
import type { Blocker } from "@/util/specFolder/types/index.js";

/**
 * Exactly what a confirmed call would remove: the module folder (POSIX, relative to the
 * project root), its absolute place, every entry beneath it, and the confirm code that
 * proves this state: a digest over the folder, every entry and every byte.
 */
export type Listing = {
	folder: string;
	abs: string;
	entries: SubtreeEntry[];
	code: string;
};

/** Why a call removed nothing; `blocked` carries every blocker with its project-relative path. */
export type DiscardRefusal =
	| { kind: "folder"; why: Exclude<ModuleFolder["kind"], "ok"> }
	| { kind: "blocked"; blockers: Blocker[] }
	| { kind: "no-spec" }
	| { kind: "stale-confirm" };

/** What a discard call came to. An empty `leftovers` on `failed` means the project is as it was; a `workLeft` on `removed` is a working folder that could not be removed. */
export type DiscardResult =
	| { kind: "listed"; listing: Listing }
	| { kind: "removed"; listing: Listing; workLeft: string | null }
	| { kind: "refused"; path: string; refusal: DiscardRefusal }
	| { kind: "failed"; path: string; error: string; leftovers: string[] };

/** Which file or folder a path names: the volume and the file's number on it. */
export type Identity = { dev: bigint; ino: bigint };

/**
 * The private folder a removal works in, beside the module: `folderAbs` holds the module
 * while it is set aside, `heldAbs` the listed files taken out of it (named by their number)
 * and `copiesAbs` one copy of each (the same names). `identities` says which folder each of
 * the four is: taken right after it was made (the module's own once its rename is verified),
 * `null` when it was not made or is not known, and nothing is ever done in or to such a
 * folder. A folder that is made again gets a new identity in a new `Work`, never by changing
 * the old value.
 */
export type Work = {
	abs: string;
	folderAbs: string;
	heldAbs: string;
	copiesAbs: string;
	identities: { abs: Identity | null; folder: Identity | null; held: Identity | null; copies: Identity | null };
};

/**
 * One listed file taken out of the set-aside module. `rel` is its place inside the module,
 * `identity` the file as it was when held, and `bytes` what it held then, for comparing
 * only: the held file and its copy are the two places its bytes live. `copyIdentity` is the
 * copy as it was written, `null` while it is not known to be in place. `unlinked` is set once
 * the held file has been deleted, after which only the copy remains.
 */
export type HeldFile = {
	rel: string;
	heldAbs: string;
	copyAbs: string;
	identity: Identity;
	copyIdentity: Identity | null;
	bytes: Buffer;
	unlinked: boolean;
};
