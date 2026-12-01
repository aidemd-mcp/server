import type { EpicOption } from "@/types/index.js";
import type { FilterOption } from "@/observer/page/types/index.js";
import NO_EPIC from "@/observer/page/SessionView/shared/noEpic/index.js";

/** The epic filter's checkboxes: the read's epic titles in its order, then `No epic`. */
export default function buildEpicOptions({ epicOptions }: { epicOptions: readonly EpicOption[] }): FilterOption[] {
	return [...epicOptions.map((epic) => ({ value: epic.slug, label: epic.title })), { value: NO_EPIC, label: "No epic" }];
}
