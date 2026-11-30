import brainContract from "@/service/brainContract/index.js";
import type { BrainCategoryResult, BrainChangeTarget } from "@/types/index.js";
import resolveProjectRoot from "../resolveProjectRoot/index.js";
import applyChange from "./applyChange/index.js";
import insertMissingSections from "./insertMissingSections/index.js";
import previewChange from "./previewChange/index.js";
import previewSeedNote from "./previewSeedNote/index.js";

/**
 * The brain category of `aide_upgrade`, dispatched by which inputs are present:
 *
 * - no `brainChange` — inserts every missing section tool-side (`insertMissingSections`);
 * - `brainChange` with `seedText` — previews one seeded brain note read-only as seed-change,
 *   seed-current or seed-customized (`previewSeedNote`); the agent, not this tool, writes it;
 * - `brainChange` without `beforeHash` — previews that one stale section or the legacy
 *   launcher as a before/after diff with its byte-exact hash, read-only (`previewChange`);
 * - `brainChange` with `beforeHash` — applies that one change only if its bytes are
 *   unchanged since the preview (`applyChange`).
 *
 * An apply cannot happen without a hash only a preview produces, so a bare category call
 * can never migrate an existing section.
 */
export default async function brainCategory({
	root,
	path,
	brainChange,
	beforeHash,
	seedText,
}: {
	root: string;
	path?: string;
	brainChange?: BrainChangeTarget;
	beforeHash?: string;
	seedText?: string;
}): Promise<BrainCategoryResult> {
	// 1. Address the same project detection does.
	const projectRoot = resolveProjectRoot(root, path);

	// 2. No selector: insert what is missing.
	if (!brainChange) return insertMissingSections({ projectRoot });

	// 3. Selector with seed text: read-only preview of the one seeded note.
	if (seedText !== undefined) {
		const seedEntry = brainContract.find((entry) => entry.marker === brainChange);
		if (seedEntry?.role !== "seed") {
			return {
				outcome: "refused",
				instructions: `seedText is only valid for a seed section; \`${brainChange}\` is not one.`,
			};
		}
		return previewSeedNote({ target: seedEntry.marker, seedText });
	}

	// 4. Selector without a hash: read-only preview of the one change.
	if (!beforeHash) return previewChange({ projectRoot, target: brainChange });

	// 5. Selector with the previewed hash: the guarded apply.
	return applyChange({ projectRoot, target: brainChange, beforeHash });
}
