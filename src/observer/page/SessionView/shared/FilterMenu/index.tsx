import { useRef, useState, type KeyboardEvent } from "react";
import Icon from "@/observer/page/shared/Icon/index.js";
import type { FilterOption } from "@/observer/page/types/index.js";
import FilterPanel from "./FilterPanel/index.js";
import closeOnEscape from "./closeOnEscape/index.js";

/**
 * A multiple-choice filter: a button named `<label>` (`<label> (n)` when n boxes are ticked) with
 * `aria-expanded`, and below it, in the page flow, the `FilterPanel` of its options. It opens in the
 * flow, not as a floating panel, because the short bottom drawer would cut a floating one off. Escape
 * closes only the menu, returns focus to its button, and does not reach the drawer's own Escape.
 * `chosen` holds the ticked option values; picking calls `onChange` with the new list.
 */
export default function FilterMenu({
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
	const [open, setOpen] = useState(false);
	const button = useRef<HTMLButtonElement>(null);
	const onKeyDown = (event: KeyboardEvent<HTMLDivElement>): void => {
		const took = closeOnEscape({ event, open, close: () => setOpen(false) });
		if (took) button.current?.focus();
	};
	return (
		<div className="av-fmenu" onKeyDown={onKeyDown}>
			<button ref={button} type="button" className="av-btn" aria-expanded={open} onClick={() => setOpen(!open)}>
				{chosen.length > 0 ? `${label} (${chosen.length})` : label}
				<Icon name="chev-d" />
			</button>
			{open && <FilterPanel label={label} options={options} chosen={chosen} onChange={onChange} />}
		</div>
	);
}
