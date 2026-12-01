import type { FilterOption } from "@/observer/page/types/index.js";
import toggleChoice from "../toggleChoice/index.js";
import groupOptions from "./groupOptions/index.js";

/**
 * The open part of a `FilterMenu`: a `fieldset` whose `legend` is the menu's label, with one labelled
 * checkbox per option. Options that name a `group` sit in a nested `fieldset` under that group's own
 * `legend`. Ticking a box calls `onChange` with the new choice list, in the options' order.
 */
export default function FilterPanel({
	label,
	options,
	chosen,
	onChange,
}: {
	label: string;
	options: readonly FilterOption[];
	chosen: readonly string[];
	onChange(chosen: string[]): void;
}) {
	const on = new Set(chosen);
	const box = (option: FilterOption) => (
		<label key={option.value} className="fm-opt">
			<input type="checkbox" checked={on.has(option.value)} onChange={() => onChange(toggleChoice({ options, chosen, value: option.value }))} />
			{option.label}
		</label>
	);
	return (
		<fieldset className="av-fmenu-panel">
			<legend>{label}</legend>
			{groupOptions(options).map((group) =>
				group.name === null ? (
					group.options.map(box)
				) : (
					<fieldset key={group.name} className="fm-group">
						<legend>{group.name}</legend>
						{group.options.map(box)}
					</fieldset>
				),
			)}
		</fieldset>
	);
}
