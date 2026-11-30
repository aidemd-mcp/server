import type { SeedNoteMatch, SeedSectionMarker } from "@/types/index.js";
import brainContract from "@/service/brainContract/index.js";
import fingerprintSection from "../fingerprintSection/index.js";
import outdatedSeedNotes from "../outdatedSeedNotes/index.js";
import parseBundledTemplate from "../parseBundledTemplate/index.js";
import splitSeedFrontmatter from "./splitSeedFrontmatter/index.js";

/**
 * Says how a note already in the brain relates to the bundled seed of its
 * marker, so a seeded note can be offered for a consented overwrite only when
 * it is a known older bundled version.
 *
 * Both sides are compared as bodies: the current seed (read from the bundled
 * template, never pinned) and the note's text each lose their leading
 * frontmatter block and are fingerprinted with `fingerprintSection`, so
 * line endings, edge blank lines and whether the reader included the
 * frontmatter cannot change the answer.
 *
 * - `"current"`: the note's body is the bundled seed's body.
 * - `"outdated"`: it is listed in `outdatedSeedNotes` for the marker.
 * - `"customized"`: it is neither, so it is the user's own text.
 *
 * Pure: reads nothing but the bundled template and never throws on any `text`.
 */
export default function classifySeedNote({
	marker,
	text,
}: {
	marker: SeedSectionMarker;
	text: string;
}): SeedNoteMatch {
	const field = brainContract.find((entry) => entry.marker === marker)?.field;
	if (field === undefined) return "customized";
	const currentFingerprint = fingerprintSection(splitSeedFrontmatter(parseBundledTemplate()[field]));
	const noteFingerprint = fingerprintSection(splitSeedFrontmatter(text));
	if (noteFingerprint === currentFingerprint) return "current";
	const knownOutdated = outdatedSeedNotes[marker]?.some((version) => version.fingerprint === noteFingerprint);
	return knownOutdated ? "outdated" : "customized";
}
