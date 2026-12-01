import type { FilterOption, BacklogViewState } from "@/observer/page/types/index.js";
import FilterMenu from "@/observer/page/SessionView/shared/FilterMenu/index.js";
import ViewSheet from "@/observer/page/SessionView/shared/ViewSheet/index.js";
import describeHidden from "@/observer/page/SessionView/shared/describeHidden/index.js";

/** The sort choices in segment order, with the word on each button. */
const SORTS: { id: BacklogViewState["sort"]; label: string }[] = [
	{ id: "created", label: "Created" },
	{ id: "priority", label: "Priority" },
];

/**
 * The Backlog view's controls: the `Epic` filter menu, a two-button `Sort` segment (`Created`,
 * `Priority`, the chosen one `aria-pressed`) and, while the epic filter hides rows, `<n> rows hidden`
 * with `Show all`, which clears the filter. On a phone they sit inside the `View` sheet, whose number
 * is the count of narrowed filters. Every change calls `onChange` with the whole new state.
 */
export default function Controls({
	view,
	options,
	hidden,
	narrow,
	onChange,
}: {
	view: BacklogViewState;
	options: readonly FilterOption[];
	hidden: number;
	narrow: boolean;
	onChange(next: BacklogViewState): void;
}) {
	const controls = (
		<div className="pl-controls">
			<FilterMenu label="Epic" options={options} chosen={view.epics} onChange={(epics) => onChange({ ...view, epics })} />
			<div className="av-seg" role="group" aria-label="Sort">
				{SORTS.map((sort) => (
					<button key={sort.id} type="button" aria-pressed={view.sort === sort.id} onClick={() => onChange({ ...view, sort: sort.id })}>
						{sort.label}
					</button>
				))}
			</div>
			{hidden > 0 && (
				<span className="pl-hidden">
					<span className="t2" role="status">
						{describeHidden({ count: hidden })}
					</span>
					<button type="button" className="av-btn" onClick={() => onChange({ ...view, epics: [] })}>
						Show all
					</button>
				</span>
			)}
		</div>
	);
	return narrow ? <ViewSheet active={view.epics.length > 0 ? 1 : 0}>{controls}</ViewSheet> : controls;
}
