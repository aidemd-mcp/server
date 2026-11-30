import applyValue from "@/util/governedValue/applyValue/index.js";
import read from "@/util/governedValue/read/index.js";
import type { ApplyResult, CurrentValue, GovernedField } from "@/util/governedValue/types/index.js";
import type { FileChange } from "../../../types/index.js";

type Resets = FileChange["resets"];

type Outcome = { kind: "ok"; content: string; resets: Resets } | { kind: "refused"; detail: string };

const NOT_SET = "not set";

/** How a value already on file reads in the report: the value, the unreadable text as written, or `not set`. */
function describeCurrent(current: CurrentValue): string {
	if (current.state === "set") return current.value;
	if (current.state === "invalid") return current.raw;
	return NOT_SET;
}

/** Turns a refused write into the sentence that names the field. */
function refuse({ field, result }: { field: GovernedField; result: Extract<ApplyResult, { status: "refused" }> }): Outcome {
	return { kind: "refused", detail: `${field} cannot be set: ${result.detail}` };
}

/** Lowers the alignment to `unreviewed` unless the spec already reads exactly that under the current name. */
function resetAlignment({ content }: { content: string }): Outcome {
	const held = read({ content, kind: "intent-spec" });
	if (held.status === "unparsable") return { kind: "refused", detail: `the frontmatter cannot be read: ${held.detail}` };

	const alreadyUnreviewed =
		!held.legacy && !held.ambiguous && held.current.state === "set" && held.current.value === "unreviewed";
	if (alreadyUnreviewed) return { kind: "ok", content, resets: [] };

	const result = applyValue({ content, kind: "intent-spec", field: "alignment", value: "unreviewed" });
	if (result.status === "refused") return refuse({ field: "alignment", result });
	const before = describeCurrent(held.current);
	return {
		kind: "ok",
		content: result.content,
		resets: [{ field: "alignment", from: held.legacy ? `${before} (recorded as status)` : before, to: "unreviewed" }],
	};
}

/** Lowers the approval to `proposed` when the spec records `approved` or nothing; a recorded `proposed` stays. */
function resetApproval({ content }: { content: string }): Outcome {
	const held = read({ content, kind: "intent-spec", field: "approval" });
	if (held.status === "unparsable") return { kind: "refused", detail: `the frontmatter cannot be read: ${held.detail}` };

	const raisesNothing = held.current.state === "set" && held.current.value === "proposed";
	if (raisesNothing || held.current.state === "invalid") return { kind: "ok", content, resets: [] };

	const result = applyValue({ content, kind: "intent-spec", field: "approval", value: "proposed" });
	if (result.status === "refused") return refuse({ field: "approval", result });
	return {
		kind: "ok",
		content: result.content,
		resets: [{ field: "approval", from: describeCurrent(held.current), to: "proposed" }],
	};
}

/**
 * Lowers an intent spec's governed values for its new place: approval approved or
 * not recorded becomes `proposed`, an alignment that does not read as exactly
 * `unreviewed` under its current name becomes `unreviewed`. It never writes any
 * other value, so nothing is ever raised. Pure on text, one line per value through
 * `applyValue`; any refusal of that write is returned with its detail, naming the
 * field. The alignment goes first so a new approval line follows it.
 */
export default function resetValues({ content }: { content: string }): Outcome {
	const alignment = resetAlignment({ content });
	if (alignment.kind === "refused") return alignment;

	const approval = resetApproval({ content: alignment.content });
	if (approval.kind === "refused") return approval;

	return { kind: "ok", content: approval.content, resets: [...alignment.resets, ...approval.resets] };
}
