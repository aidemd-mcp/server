import { basename } from "node:path";
import readApproval from "@/util/governedValue/readApproval/index.js";
import readFolderSpec from "@/util/readFolderSpec/index.js";
import hasIntentSpec from "../hasIntentSpec/index.js";

/**
 * The gate a plan passes before scaffold writes it: the folder's own intent spec
 * must exist and not be proposed. Returns the one-line refusal, or `null` when the
 * plan may be scaffolded. `directory` is the caller's wording, used in the text
 * only. A spec recording no approval predates the field and passes; a spec whose
 * approval cannot be read is refused rather than guessed at. Ancestor specs are
 * never consulted.
 */
export default async function checkPlanSpec({
	folder,
	directory,
	existing,
}: {
	folder: string;
	directory: string;
	existing: string[];
}): Promise<string | null> {
	const noSpec = `Refused plan.aide — ${directory} holds no intent spec (.aide or intent.aide); write the folder's intent spec first, then scaffold the plan`;
	if (!hasIntentSpec(existing)) return noSpec;

	const spec = await readFolderSpec({ folder });
	if (spec === null) return noSpec;

	const name = basename(spec.path);
	const approval = readApproval({ content: spec.content });
	if (approval === "unreadable") {
		return `Refused plan.aide — the approval of the intent spec in ${directory} (${name}) cannot be read; correct it first, then scaffold the plan`;
	}
	if (approval === "proposed") {
		return `Refused plan.aide — the intent spec in ${directory} (${name}) is still proposed; have it approved first, then scaffold the plan`;
	}
	return null;
}
