import type { AideFile, ValidationWarning } from "@/types/index.js";

/**
 * Judges the intent specs (`.aide` / `intent.aide`) of one folder already known to hold no
 * code. A proposed spec is a draft awaiting its build, so any proposed spec means no finding.
 * Otherwise an unreadable approval is reported as an orphaned spec, and an approved spec (or
 * one whose approval is not known, which counts as approved) is reported as approved with no
 * code yet. `path` is the folder's path relative to the project root.
 */
export default function judgeCodelessSpec({
	specs,
	path,
}: {
	specs: AideFile[];
	path: string;
}): ValidationWarning | null {
	if (specs.some((spec) => spec.approval === "proposed")) return null;

	if (specs.some((spec) => spec.approval === "unreadable")) {
		return {
			kind: "orphaned-spec",
			path,
			message:
				"Spec has nothing to govern: this folder and its subfolders hold no code (only AIDE files, Markdown and dot-files).",
		};
	}

	return {
		kind: "approved-without-code",
		path,
		message:
			"Approved with no code yet: this folder and its subfolders hold no code (only AIDE files, Markdown and dot-files).",
	};
}
