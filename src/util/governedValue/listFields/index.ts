import { APPROVAL_FIELD, GOVERNED_FIELDS } from "../fields/index.js";
import type { GovernedFieldEntry, GovernedKind } from "../types/index.js";

/**
 * The one place that knows a kind's full field list: an intent spec carries
 * alignment then approval; every other governed kind carries its one status entry.
 * Entries come from the field constants, never restated.
 */
export default function listFields({
	kind,
}: {
	kind: GovernedKind;
}): readonly GovernedFieldEntry[] {
	const own = GOVERNED_FIELDS[kind];
	if (kind !== "intent-spec") return [own];

	return [own, APPROVAL_FIELD];
}
