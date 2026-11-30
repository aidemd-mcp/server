import type {
	CurrentValue,
	GovernedField,
	GovernedKind,
	SpecApproval,
} from "@/util/governedValue/types/index.js";

/** Every reason the tool refuses a call, discriminated on `kind`; each carries what its report line needs to name the cause. */
export type FrontmatterRefusal =
	| { kind: "pairing" }
	| { kind: "outside-root" }
	| { kind: "missing" }
	| { kind: "not-a-file" }
	| { kind: "not-aide" }
	| { kind: "ungoverned"; which: "session" | "research" | "config" }
	| { kind: "unparsable"; detail: string }
	| { kind: "no-frontmatter"; field: GovernedField }
	| { kind: "multi-line"; field: GovernedField }
	| { kind: "unknown-field"; field: string }
	| {
			kind: "wrong-field";
			fileKind: GovernedKind;
			field: string;
			expected: GovernedField[];
	  }
	| { kind: "ambiguous-alignment" }
	| {
			kind: "invalid-value";
			fileKind: GovernedKind;
			field: GovernedField;
			value: string;
			allowed: string[];
	  }
	| {
			kind: "transition";
			field: GovernedField;
			from: CurrentValue;
			to: string;
			allowed: string[];
	  }
	| { kind: "final"; field: GovernedField; value: string }
	| { kind: "open-items"; items: { line: number; text: string }[] }
	| { kind: "plan-not-completed"; plan: string }
	| { kind: "ancestors-not-approved"; specs: { path: string; approval: Exclude<SpecApproval, "approved"> }[] }
	| {
			kind: "own-spec-not-approved";
			fileKind: "plan" | "brief";
			spec: string | null;
			approval: Exclude<SpecApproval, "approved"> | "missing";
	  };

/** What `frontmatter(root, input)` returns: a read, a change, a no-change, or a refusal; each names the file. */
export type FrontmatterOutcome =
	| {
			kind: "read";
			path: string;
			field: GovernedField;
			current: CurrentValue;
			legacy: boolean;
			approval?: CurrentValue;
	  }
	| {
			kind: "changed";
			path: string;
			field: GovernedField;
			from: CurrentValue;
			to: string;
			movedFromLegacy: boolean;
	  }
	| { kind: "unchanged"; path: string; field: GovernedField; value: string }
	| { kind: "refused"; path: string; refusal: FrontmatterRefusal };
