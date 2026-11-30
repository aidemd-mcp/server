import type { ApprovalValue } from "@/util/governedValue/types/index.js";
import type { SubtreeEntry } from "@/util/listSubtree/index.js";

/**
 * One reason a folder is more than a set of intent specs. `inspect` reports every
 * reason but the last three, with `path` relative to its `dir`; `approved`,
 * `no-approval` and `approval-unreadable` are a tool's own rule about approvals,
 * worded here with the rest so the sentences exist once.
 */
export type Blocker = {
	path: string;
	why:
		| "plan"
		| "brief"
		| "todo"
		| "not-a-spec"
		| "link"
		| "unreadable"
		| "unknown-type"
		| "hidden-folder"
		| "build-or-dependency"
		| "approved"
		| "no-approval"
		| "approval-unreadable";
};

/** One intent spec of a folder: its bytes and text as read, and its approval (`none` when it records none). */
export type SpecFile = {
	rel: string;
	bytes: Buffer;
	content: string;
	approval: ApprovalValue | "none" | "unreadable";
};

/** What a folder holds: the full listing, its readable intent specs, what stops it from being only specs, and whether a spec lies directly in it. */
export type SpecFolder = {
	entries: SubtreeEntry[];
	specs: SpecFile[];
	blockers: Blocker[];
	hasOwnSpec: boolean;
};
