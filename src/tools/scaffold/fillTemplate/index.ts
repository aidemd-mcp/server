import { parseDocument, Scalar, visit } from "yaml";
import locate from "@/util/frontmatterBlock/locate/index.js";
import type { AideFrontmatter } from "@/types/index.js";

/** The frontmatter fields a caller can pass; each outcome list is optional on its own. */
type PassedFrontmatter = Omit<AideFrontmatter, "outcomes"> & {
	outcomes?: Partial<NonNullable<AideFrontmatter["outcomes"]>>;
};

/** The paths a caller can fill, each paired with the value passed for it (undefined means not passed). */
function passedFields(frontmatter: PassedFrontmatter): Array<[string[], string | string[] | undefined]> {
	return [
		[["scope"], frontmatter.scope],
		[["description"], frontmatter.description],
		[["intent"], frontmatter.intent],
		[["outcomes", "desired"], frontmatter.outcomes?.desired],
		[["outcomes", "undesired"], frontmatter.outcomes?.undesired],
	];
}

/** True for a string a plain or block scalar would not give back exactly once the frontmatter block is trimmed. */
function needsQuotes(value: string): boolean {
	return /[\r\n]/.test(value) || value !== value.trim();
}

/**
 * Writes the passed frontmatter fields over their placeholders in a template. Only the
 * fields the template already has a key for are set, so every other byte of the template
 * stays as it was; a template with no frontmatter block, or a call with nothing passed,
 * comes back unchanged. Values that contain line breaks or edge whitespace are double
 * quoted so they read back exactly; everything else keeps the style the yaml library picks.
 */
export default function fillTemplate({
	template,
	frontmatter,
}: {
	template: string;
	frontmatter: PassedFrontmatter;
}): string {
	const fields = passedFields(frontmatter).filter(([, value]) => value !== undefined);
	if (fields.length === 0) return template;

	const block = locate(template);
	if (block === null || block.lines.length === 0) return template;

	const spanEnd = block.lines[block.lines.length - 1].termEnd;
	const document = parseDocument(template.slice(block.insertAt, spanEnd));

	for (const [path, value] of fields) {
		if (!document.hasIn(path)) continue;
		const node = document.createNode(value);
		visit(node, {
			Scalar(_key, scalar) {
				if (typeof scalar.value === "string" && needsQuotes(scalar.value)) scalar.type = Scalar.QUOTE_DOUBLE;
			},
		});
		document.setIn(path, node);
	}

	const rendered = document.toString({ lineWidth: 0, doubleQuotedMinMultiLineLength: Infinity });
	const filled = block.eol === "\r\n" ? rendered.replace(/\n/g, "\r\n") : rendered;
	return template.slice(0, block.insertAt) + filled + template.slice(spanEnd);
}
