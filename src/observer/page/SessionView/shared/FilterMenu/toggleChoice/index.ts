import type { FilterOption } from "@/observer/page/types/index.js";

/**
 * The choice list after `value` is switched: added when it was off, removed when it was on. The result
 * follows the options' order, whatever order the boxes were ticked in.
 */
export default function toggleChoice({
	options,
	chosen,
	value,
}: {
	options: readonly FilterOption[];
	chosen: readonly string[];
	value: string;
}): string[] {
	const on = new Set(chosen);
	if (on.has(value)) on.delete(value);
	else on.add(value);
	return options.filter((option) => on.has(option.value)).map((option) => option.value);
}
