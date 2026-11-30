import type { APPROVAL_FIELD, GOVERNED_FIELDS } from "../fields/index.js";

/** File kinds that carry a governed frontmatter field: intent specs carry alignment and approval; plans, todo lists and briefs carry status. */
export type GovernedKind = "intent-spec" | "plan" | "todo" | "brief";

/** Every kind `classifyAideFile` can return: the governed kinds plus the AIDE files that carry no governed field and non-AIDE names. */
export type AideFileKind =
	| GovernedKind
	| "research"
	| "session"
	| "config"
	| "not-aide";

/** The frontmatter keys governed here: an intent spec's alignment and approval, and the status of a plan, todo list or brief. */
export type GovernedField = "alignment" | "status" | "approval";

/** An intent spec's alignment value, derived from the one value list in GOVERNED_FIELDS. */
export type AlignmentValue =
	(typeof GOVERNED_FIELDS)["intent-spec"]["values"][number];

/** A plan, todo list or brief status value, derived from the one value list in GOVERNED_FIELDS (the three kinds share it). */
export type WorkStatus = (typeof GOVERNED_FIELDS)["plan"]["values"][number];

/** An intent spec's approval value, derived from the one value list in APPROVAL_FIELD. */
export type ApprovalValue = (typeof APPROVAL_FIELD)["values"][number];

/** What a spec's approval reads as: a recorded value, or `unreadable` when the file or its frontmatter cannot be read to a valid value. */
export type SpecApproval = ApprovalValue | "unreadable";

/** What a file's governed key holds right now: a value in the kind's set, a present key with any other value (raw text after the colon), or no key at all. */
export type CurrentValue =
	| { state: "set"; value: string }
	| { state: "invalid"; raw: string }
	| { state: "not-set" };

/**
 * Where a governed line can be changed in the original content. Offsets address the
 * original string: `replace` covers the target line's text (terminator excluded),
 * `insert` is a position for a new line plus the file's line terminator, `none`
 * means no single-line edit is possible and says why.
 */
export type EditSite =
	| { kind: "replace"; start: number; end: number }
	| { kind: "insert"; at: number; eol: "\n" | "\r\n" }
	| { kind: "none"; reason: "no-frontmatter" | "multi-line" };

/** Result of reading a file's governed value: unparsable frontmatter, or the field, current value, legacy and ambiguity flags and the edit site. */
export type GovernedRead =
	| { status: "unparsable"; detail: string }
	| {
			status: "ok";
			field: GovernedField;
			current: CurrentValue;
			legacy: boolean;
			ambiguous: boolean;
			edit: EditSite;
	  };

/** One governed field of a kind: its name, allowed values and the starting value used when it is absent or invalid. */
export type GovernedFieldEntry = {
	field: GovernedField;
	values: readonly string[];
	initial: string;
};

/** Result of the one write path for a governed value: the new text, or a refusal naming why the text could not be changed safely. */
export type ApplyResult =
	| { status: "ok"; content: string; changed: boolean }
	| {
			status: "refused";
			reason:
				| "unparsable"
				| "no-frontmatter"
				| "multi-line"
				| "ambiguous"
				| "unverified";
			detail: string;
	  };
