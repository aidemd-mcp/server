import { z } from "zod";
import { readFile, access } from "node:fs/promises";
import { join, dirname, basename, isAbsolute } from "node:path";
import type { ValidationResult, ValidationWarning } from "@/types/index.js";
import scan from "@/util/scan/index.js";
import { detectAnomalies } from "@/util/classify/index.js";
import parseFrontmatter from "@/util/parseFrontmatter/index.js";
import checkAlignment from "./checkAlignment/index.js";
import checkApproval from "./checkApproval/index.js";
import checkPlanSpec from "./checkPlanSpec/index.js";

export const ValidateInput = z.object({
	path: z.string().optional().describe("Subdirectory to validate (defaults to entire project)"),
});

/** Check relative path links in .aide file content and return broken ones. */
async function checkBrokenLinks(
	filePath: string,
	content: string,
	relativePath: string,
): Promise<ValidationWarning[]> {
	const warnings: ValidationWarning[] = [];
	const dir = dirname(filePath);

	// Match relative paths: ./something or ../something
	const relPathRegex = /(?:^|\s)(\.\.?\/[^\s),\]]+)/gm;
	for (const match of content.matchAll(relPathRegex)) {
		const linkPath = match[1];
		const resolved = join(dir, linkPath);
		try {
			await access(resolved);
		} catch {
			warnings.push({
				kind: "broken-link",
				path: relativePath,
				message: `Broken relative link: ${linkPath}`,
			});
		}
	}

	return warnings;
}

/**
 * Check project health for .aide file issues:
 * - Orphaned specs (a spec in a folder that holds no code)
 * - Missing specs (orchestrators with 3+ helper imports but no .aide)
 * - Naming conflicts (.aide + intent.aide in same folder)
 * - Broken links (relative paths in spec content that don't resolve)
 * - Orphaned research (research.aide without corresponding intent spec)
 * - Plans with no intent spec beside it (plan-without-spec)
 * - Missing or unreadable alignment (intent specs only; an older status: aligned|misaligned counts)
 * - Missing or unreadable approval (intent specs only; a missing one reads as approved)
 * - An approved spec in a folder that holds no code (approved-without-code, from the structural scan)
 */
export default async function validate(root: string, path?: string): Promise<ValidationResult> {
	const result = await scan(root, path);
	const { files } = result;

	// Structural anomalies
	const warnings: ValidationWarning[] = await detectAnomalies(files, root);
	// A plan with no intent spec beside it
	warnings.push(...checkPlanSpec(files));

	// Broken link and missing-description checks
	for (const file of files) {
		try {
			const content = await readFile(file.path, "utf-8");
			const linkWarnings = await checkBrokenLinks(file.path, content, file.relativePath);
			warnings.push(...linkWarnings);

			const { frontmatter, parseError } = parseFrontmatter(content);
			if (parseError) {
				warnings.push({
					kind: "parse-error",
					path: file.relativePath,
					message: `YAML frontmatter parse error: ${parseError}`,
				});
			} else {
				if (file.type === "intent" || file.type === "research") {
					// plan.aide and todo.aide use `intent` frontmatter (not `description`) per
					// the plan-aide canonical doc — only intent and research specs require description.
					if (!frontmatter?.description) {
						warnings.push({
							kind: "missing-description",
							path: file.relativePath,
							message: "Missing or empty description field in frontmatter",
						});
					}
				}

				const alignmentWarning = checkAlignment({
					fileName: basename(file.path),
					content,
					relativePath: file.relativePath,
				});
				if (alignmentWarning) warnings.push(alignmentWarning);

				const approvalWarning = checkApproval({
					fileName: basename(file.path),
					content,
					relativePath: file.relativePath,
				});
				if (approvalWarning) warnings.push(approvalWarning);
			}
		} catch {
			// skip unreadable files
		}
	}

	return { root, warnings };
}
