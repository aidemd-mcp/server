import { readFile, writeFile } from "node:fs/promises";
import { z } from "zod";
import classifyAideFile from "@/util/governedValue/classifyAideFile/index.js";
import { APPROVAL_FIELD } from "@/util/governedValue/fields/index.js";
import applyValue from "@/util/governedValue/applyValue/index.js";
import listFields from "@/util/governedValue/listFields/index.js";
import readGovernedValue from "@/util/governedValue/read/index.js";
import type { GovernedKind } from "@/util/governedValue/types/index.js";
import checkApproval from "./checkApproval/index.js";
import checkCompletion from "./checkCompletion/index.js";
import checkTransition from "./checkTransition/index.js";
import resolveTarget from "./resolveTarget/index.js";
import type { FrontmatterOutcome, FrontmatterRefusal } from "./types/index.js";

export const FrontmatterInput = z.object({
	path: z
		.string()
		.min(1)
		.describe("The .aide file to read or change, relative to the project root"),
	field: z
		.string()
		.optional()
		.describe(
			"The governed field to change: alignment or approval (intent specs) or status (plans, todo lists, briefs). Pass with value to change; omit both to read",
		),
	value: z
		.string()
		.optional()
		.describe("The new value for the field. Pass with field to change; omit both to read"),
});

/** Every kind that carries a governed field, to tell a field no kind carries from one only another kind does. */
const GOVERNED_KINDS: readonly GovernedKind[] = ["intent-spec", "plan", "todo", "brief"];

/** Builds a refusal outcome so every exit reads the same. */
function refuse(path: string, refusal: FrontmatterRefusal): FrontmatterOutcome {
	return { kind: "refused", path, refusal };
}

/**
 * Reads or moves one governed value in one AIDE file, and reports it: an intent
 * spec's alignment or approval, or a plan's, todo list's or brief's status. A read
 * of an intent spec reports both its alignment and its approval. The tool never
 * chooses a value: callers (the aligner, QA, the user's approval, a discard)
 * decide, and the tool only enforces which moves are legal. Flow: pairing, path
 * resolution, file kind, read and parse, then either report the value (read mode)
 * or run the write checks (field, value, no-change, edit site, transition,
 * completion, approval gates), write the single line through `applyValue` and
 * report. A refused call never writes; the tool never creates or deletes a file,
 * never touches any other frontmatter key and never reads or writes a child spec.
 */
export default async function frontmatter(
	root: string,
	input: z.infer<typeof FrontmatterInput>,
): Promise<FrontmatterOutcome> {
	const { path, field, value } = input;

	// Pairing: field and value go together; one without the other is a mistake, not a read.
	if ((field === undefined) !== (value === undefined)) {
		return refuse(path, { kind: "pairing" });
	}

	// Resolve the path to a real regular file strictly inside the root, or refuse.
	const target = await resolveTarget({ root, path });
	if (target.kind === "refused") return refuse(path, target.refusal);
	const { abs, rel } = target;

	// Classify by basename: only governed kinds carry a value.
	const fileKind = classifyAideFile(rel);
	if (fileKind === "not-aide") return refuse(rel, { kind: "not-aide" });
	if (fileKind === "session" || fileKind === "research" || fileKind === "config") {
		return refuse(rel, { kind: "ungoverned", which: fileKind });
	}
	const kind: GovernedKind = fileKind;

	// Read the file and parse its own governed value once; both modes start from this read.
	const content = await readFile(abs, "utf-8");
	const own = readGovernedValue({ content, kind });
	if (own.status === "unparsable") {
		return refuse(rel, { kind: "unparsable", detail: own.detail });
	}

	// Read mode: an ambiguous alignment is refused rather than guessed; an intent spec also reports its approval.
	if (field === undefined || value === undefined) {
		if (own.ambiguous) return refuse(rel, { kind: "ambiguous-alignment" });
		if (kind !== "intent-spec") {
			return { kind: "read", path: rel, field: own.field, current: own.current, legacy: own.legacy };
		}
		const approval = readGovernedValue({ content, kind, field: APPROVAL_FIELD.field });
		if (approval.status === "unparsable") {
			return refuse(rel, { kind: "unparsable", detail: approval.detail });
		}
		return {
			kind: "read",
			path: rel,
			field: own.field,
			current: own.current,
			legacy: own.legacy,
			approval: approval.current,
		};
	}

	// Write mode: the field must be one some kind carries, and this kind must carry it.
	const carried = listFields({ kind }).find((entry) => entry.field === field);
	if (carried === undefined) {
		const carriedElsewhere = GOVERNED_KINDS.some((other) =>
			listFields({ kind: other }).some((entry) => entry.field === field),
		);
		if (!carriedElsewhere) return refuse(rel, { kind: "unknown-field", field });
		return refuse(rel, {
			kind: "wrong-field",
			fileKind: kind,
			field,
			expected: listFields({ kind }).map((entry) => entry.field),
		});
	}

	// Read the requested field; the kind's own field is already read. An unclosed block is unparsable here, so a damaged spec cannot be approved by accident.
	const read = carried.field === own.field ? own : readGovernedValue({ content, kind, field: carried.field });
	if (read.status === "unparsable") {
		return refuse(rel, { kind: "unparsable", detail: read.detail });
	}

	// A file recording alignment under both names is refused, never repaired: picking a winner would be choosing a value.
	if (read.ambiguous) return refuse(rel, { kind: "ambiguous-alignment" });

	// The requested value must be in the field's value set; this runs before transitions so a retired value like in-flight is named, not mistaken for an illegal move.
	const allowedValues: string[] = [...carried.values];
	if (!allowedValues.includes(value)) {
		return refuse(rel, {
			kind: "invalid-value",
			fileKind: kind,
			field: carried.field,
			value,
			allowed: allowedValues,
		});
	}

	// Same value under the current key is no change and passes no gate. A legacy spec holds it under the older name, so it still gets moved.
	if (!read.legacy && read.current.state === "set" && read.current.value === value) {
		return { kind: "unchanged", path: rel, field: carried.field, value };
	}

	// Without a single-line edit site there is nothing safe to rewrite.
	const { edit } = read;
	if (edit.kind === "none") {
		return refuse(rel, {
			kind: edit.reason === "no-frontmatter" ? "no-frontmatter" : "multi-line",
			field: carried.field,
		});
	}

	// Only legal moves pass; a final value (completed, abandoned) is reported as final. Re-recording a legacy spec's own value under the new key is a rename, not a value move, so it skips this check.
	const isLegacyRename = read.legacy && read.current.state === "set" && read.current.value === value;
	const transition = isLegacyRename
		? { ok: true as const }
		: checkTransition({ kind, field: carried.field, current: read.current, to: value });
	if (!transition.ok) {
		if (transition.final && read.current.state === "set") {
			return refuse(rel, {
				kind: "final",
				field: carried.field,
				value: read.current.value,
			});
		}
		return refuse(rel, {
			kind: "transition",
			field: carried.field,
			from: read.current,
			to: value,
			allowed: transition.allowed,
		});
	}

	// Completion is guarded: no open checkboxes, and a brief only after its plan.
	if (value === "completed") {
		const completionRefusal = await checkCompletion({ absPath: abs, content, kind });
		if (completionRefusal) return refuse(rel, completionRefusal);
	}

	// Approval is guarded: a spec only after every spec above it, a plan or brief only after its own spec.
	if (value === "approved") {
		const approvalRefusal = await checkApproval({ root: target.root, abs, rel, kind });
		if (approvalRefusal) return refuse(rel, approvalRefusal);
	}

	// Every refusal was checked above, so the one write path refusing here is a bug, not a user mistake.
	const applied = applyValue({ content, kind, field: carried.field, value });
	if (applied.status === "refused") {
		throw new Error(
			`aide_frontmatter: rewriting ${rel} would not read back as ${carried.field}: ${value}; nothing written (${applied.detail})`,
		);
	}

	// Verified by applyValue: write the single changed file back.
	await writeFile(abs, applied.content, "utf-8");
	return {
		kind: "changed",
		path: rel,
		field: carried.field,
		from: read.current,
		to: value,
		movedFromLegacy: read.legacy,
	};
}
