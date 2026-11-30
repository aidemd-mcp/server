import { APPROVAL_FIELD } from "@/util/governedValue/fields/index.js";
import classifyAideFile from "@/util/governedValue/classifyAideFile/index.js";
import read from "@/util/governedValue/read/index.js";
import type { ValidationWarning } from "@/types/index.js";

/**
 * Warns when an intent spec records no approval or one that cannot be read, so the
 * upgrader can find every spec still waiting to be moved to the field. A missing
 * approval reads as approved, which is why it is a finding rather than a silent
 * default. Covers the same file set as `checkAlignment`: only intent specs, by the
 * governed classifier, so plans, todo lists, briefs, research, the session record
 * and brain.aide never warn. A value outside the allowed list, and frontmatter that
 * cannot be read at all (bad YAML, a block that never closes), are both
 * `invalid-approval`.
 */
export default function checkApproval({
	fileName,
	content,
	relativePath,
}: {
	fileName: string;
	content: string;
	relativePath: string;
}): ValidationWarning | null {
	if (classifyAideFile(fileName) !== "intent-spec") return null;

	const approval = read({ content, kind: "intent-spec", field: APPROVAL_FIELD.field });
	if (approval.status === "unparsable") {
		return {
			kind: "invalid-approval",
			path: relativePath,
			message: `approval cannot be read (${approval.detail})`,
		};
	}
	if (approval.current.state === "not-set") {
		return {
			kind: "missing-approval",
			path: relativePath,
			message: "Missing approval field in frontmatter (it reads as approved until one is recorded)",
		};
	}
	if (approval.current.state === "invalid") {
		return {
			kind: "invalid-approval",
			path: relativePath,
			message: `approval value "${approval.current.raw}" is not one of ${APPROVAL_FIELD.values.join(", ")}`,
		};
	}
	return null;
}
