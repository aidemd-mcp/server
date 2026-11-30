import read from "../read/index.js";
import listFields from "../listFields/index.js";
import rewriteFieldLine from "../rewriteFieldLine/index.js";
import type { ApplyResult, GovernedField, GovernedKind } from "../types/index.js";

/**
 * The one write path for a governed value, pure on text: it takes a file's content
 * and returns the new content, or a refusal naming why the text could not be
 * changed safely. It knows nothing of transitions or gates; those are the caller's
 * rule. Throws when `kind` does not carry `field` or `value` is not one of the
 * field's values, since both are caller bugs. Refuses unparsable frontmatter, an
 * alignment recorded under both names, and a line that cannot be edited in a
 * single line. A value already held under the current name returns the same
 * content, `changed: false`. Otherwise it rewrites exactly one line, reads the new
 * content back and reports `changed: true` only if it reads as exactly that value
 * under the current name, never legacy and never ambiguous.
 */
export default function applyValue({
	content,
	kind,
	field,
	value,
}: {
	content: string;
	kind: GovernedKind;
	field: GovernedField;
	value: string;
}): ApplyResult {
	const entry = listFields({ kind }).find((candidate) => candidate.field === field);
	if (entry === undefined) throw new Error(`kind "${kind}" does not carry the governed field "${field}"`);
	if (!entry.values.includes(value)) {
		throw new Error(`"${value}" is not a value of "${field}"; allowed: ${entry.values.join(", ")}`);
	}

	const current = read({ content, kind, field });
	if (current.status === "unparsable") {
		return { status: "refused", reason: "unparsable", detail: current.detail };
	}
	if (current.ambiguous) {
		return {
			status: "refused",
			reason: "ambiguous",
			detail: `${field} is recorded under both "${field}" and the older "status" name`,
		};
	}

	if (!current.legacy && current.current.state === "set" && current.current.value === value) {
		return { status: "ok", content, changed: false };
	}

	const { edit } = current;
	if (edit.kind === "none") {
		return {
			status: "refused",
			reason: edit.reason,
			detail:
				edit.reason === "no-frontmatter"
					? "the file has no frontmatter block"
					: `the ${field} line is not a single-line value`,
		};
	}

	const rewritten = rewriteFieldLine({ content, edit, key: field, value });
	const verify = read({ content: rewritten, kind, field });
	const verified =
		verify.status === "ok" &&
		verify.current.state === "set" &&
		verify.current.value === value &&
		!verify.legacy &&
		!verify.ambiguous;
	if (!verified) {
		return {
			status: "refused",
			reason: "unverified",
			detail: `rewriting would not read back as ${field}: ${value}`,
		};
	}
	return { status: "ok", content: rewritten, changed: true };
}
