import brainContract from "@/service/brainContract/index.js";
import { classifySeedNote, parseBundledTemplate } from "@/service/install/provisionBrain/index.js";
import type { BrainCategoryResult, SeedSectionMarker } from "@/types/index.js";

/**
 * The brain category's read-only preview of one seeded brain note: says whether the text the
 * agent read from the brain is the current bundled seed, a known older version of it, or the
 * user's own text, so the `aide-brain` config flow can offer a consented overwrite of outdated notes.
 *
 * Only the bundled template is consulted: no file is read and the host brain config is never
 * opened, so a custom backend's own seeds simply come back `seed-customized` and are never
 * offered. Nothing is written; the user's yes and the agent's own brain write are the apply.
 * `before` is `seedText` unchanged; `after` is the bundled seed with leading and trailing blank
 * lines dropped, frontmatter included.
 */
export default function previewSeedNote({
	target,
	seedText,
}: {
	target: SeedSectionMarker;
	seedText: string;
}): BrainCategoryResult {
	const entry = brainContract.find((candidate) => candidate.role === "seed" && candidate.marker === target);
	if (!entry || entry.role !== "seed") throw new Error(`previewSeedNote target ${target} is not a seed section of the brain contract`);
	const { seedPath } = entry;

	const match = classifySeedNote({ marker: target, text: seedText });
	if (match === "current") {
		return {
			outcome: "seed-current",
			target,
			instructions: `This note already matches the bundled seed for \`${seedPath}\`. Nothing to change.`,
		};
	}
	if (match === "customized") {
		return {
			outcome: "seed-customized",
			target,
			instructions: `This note matches no bundled version of the seed for \`${seedPath}\`, so it is the user's own text. Never offer to overwrite it.`,
		};
	}

	const after = parseBundledTemplate()[entry.field].replace(/^\s*\n/, "").replace(/\s+$/, "");
	return {
		outcome: "seed-change",
		target,
		before: seedText,
		after,
		instructions: `This note is an older version of the bundled seed for \`${seedPath}\`. Show the user \`before\` and \`after\` and ask. Only on their yes, overwrite the note at \`${seedPath}\` with \`after\` through the brain's write tool, passing its leading \`---\` block as the note's frontmatter and the rest as its content. On no, leave the note as it is.`,
	};
}
