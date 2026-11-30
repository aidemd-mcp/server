import parseFrontmatter from "@/util/parseFrontmatter/index.js";
import listAncestorSpecs from "@/util/listAncestorSpecs/index.js";
import readGovernedValue from "@/util/governedValue/read/index.js";
import readApproval from "@/util/governedValue/readApproval/index.js";

/**
 * List the intent specs from the project root down to the target's parent, through
 * the shared ancestor lookup, and render them top-down (root first, target-parent
 * last) so agents read broadest context first before drilling into the subtree.
 *
 * The target directory's own specs are excluded — those appear in the subtree
 * section rendered by buildTree. This function is concerned only with the
 * inherited lineage above the target.
 *
 * Each line carries a badge for the spec's alignment, read through the shared
 * governed-value reader so the older `status` name is understood: `[aligned]` or
 * `[misaligned]`. The default `unreviewed`, an unset or invalid value and an
 * unparsable block render no badge. A spec still awaiting approval adds
 * `[proposed]` after it; an approved, missing, invalid or unreadable approval
 * adds nothing, since an invalid approval is validate's finding.
 *
 * A spec that exists but could not be read has no content to render and is skipped.
 *
 * Returns `"Ancestor chain:\n" + lines` when at least one ancestor spec is
 * found, or an empty string if the target is the root (no ancestors above it).
 */
export default async function buildAncestorChain(root: string, targetPath: string): Promise<string> {
	const specs = await listAncestorSpecs({ root, target: targetPath });

	const lines: string[] = [];

	for (const spec of specs) {
		if (spec.content === null) continue;

		const { frontmatter, parseError } = parseFrontmatter(spec.content);
		const description = frontmatter?.description || (frontmatter?.intent ? frontmatter.intent.split(/[.\n]/)[0] : undefined);
		const governed = readGovernedValue({ content: spec.content, kind: "intent-spec" });
		const alignment = governed.status === "ok" && governed.current.state === "set" ? governed.current.value : undefined;

		let line = `  ${spec.relativePath}`;
		if (description) {
			line += ` — ${description}`;
		}
		// Alignment badge renders whenever aligned or misaligned, regardless of whether description is present
		if (alignment === "aligned" || alignment === "misaligned") {
			line += ` [${alignment}]`;
		}
		if (readApproval({ content: spec.content }) === "proposed") {
			line += " [proposed]";
		}
		if (parseError) {
			line += ` ⚠ YAML parse error: ${parseError}`;
		}
		// If no description and no badge, show path alone (no em-dash, no fabrication)

		lines.push(line);
	}

	if (lines.length === 0) return "";

	return `Ancestor chain:\n${lines.join("\n")}`;
}
