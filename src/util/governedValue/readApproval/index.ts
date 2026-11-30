import { APPROVAL_FIELD } from "../fields/index.js";
import read from "../read/index.js";
import type { SpecApproval } from "../types/index.js";

/**
 * The one place an intent spec's approval is judged, so scan, discover, scaffold,
 * frontmatter, move, discard and status all agree. A file that could not be read
 * (`content: null`), frontmatter that cannot be parsed and a value outside the set
 * all read as `unreadable`; an absent value reads as `APPROVAL_FIELD.missing`, so
 * specs written before the field existed count as approved. Pure.
 */
export default function readApproval({ content }: { content: string | null }): SpecApproval {
	if (content === null) return "unreadable";

	const approval = read({ content, kind: "intent-spec", field: APPROVAL_FIELD.field });
	if (approval.status === "unparsable") return "unreadable";
	if (approval.current.state === "invalid") return "unreadable";
	if (approval.current.state === "not-set") return APPROVAL_FIELD.missing;
	return approval.current.value as SpecApproval;
}
