import type { FilterOption } from "@/observer/page/types/index.js";

/** The options of one heading; `name` is null for options that sit under none. */
export type OptionGroup = { name: string | null; options: FilterOption[] };

/**
 * The options split by their `group`, in the order each group first shows. Options with no group come
 * as one group with a null name, in the place of the first of them.
 */
export default function groupOptions(options: readonly FilterOption[]): OptionGroup[] {
	const groups: OptionGroup[] = [];
	for (const option of options) {
		const name = option.group ?? null;
		const found = groups.find((group) => group.name === name);
		if (found) found.options.push(option);
		else groups.push({ name, options: [option] });
	}
	return groups;
}
