import type { MutableRefObject } from "react";
import type { AxisScroll, DrawerItem, TimelineModel } from "@/observer/page/types/index.js";
import AxisHead from "./AxisHead/index.js";
import TimelineRow from "./TimelineRow/index.js";
import useAxisScroll from "./useAxisScroll/index.js";

/**
 * The roadmap as one real table in one scroll box that scrolls both ways (a focusable `region`
 * named `Roadmap timeline`). Columns are Title, Start, End and Status, which stay at the left while
 * the axis scrolls, and the axis, whose header stays at the top. On a phone only the title column is
 * fixed, with the dates and status under each title. The box restores where the viewer left it
 * (`useAxisScroll`); nothing here renders on scroll. A row's title button, or a sprint's bar, opens
 * the sprint through `onOpen`, as does each sprint mark in the axis header; an epic's toggle goes to `onToggle`.
 */
export default function Timeline({
	model,
	narrow,
	scroll,
	onToggle,
	onOpen,
}: {
	model: TimelineModel;
	narrow: boolean;
	scroll: MutableRefObject<AxisScroll>;
	onToggle(key: string): void;
	onOpen(item: DrawerItem): void;
}) {
	const attach = useAxisScroll({ axis: model.axis, scroll });
	const { axis } = model;
	return (
		<div className="rm-scroll" role="region" aria-label="Roadmap timeline" tabIndex={0} ref={attach}>
			<table className="rm-table" style={{ width: `calc(var(--rm-fixed) + ${axis.width}px)` }}>
				<colgroup>
					<col className="rm-col1" />
					{!narrow && <col className="rm-col2" />}
					{!narrow && <col className="rm-col3" />}
					{!narrow && <col className="rm-col4" />}
					<col style={{ width: axis.width }} />
				</colgroup>
				<thead>
					<tr>
						<th scope="col" className="rm-c1">
							Title
						</th>
						{!narrow && (
							<>
								<th scope="col" className="rm-c2">
									Start
								</th>
								<th scope="col" className="rm-c3">
									End
								</th>
								<th scope="col" className="rm-c4">
									Status
								</th>
							</>
						)}
						<th scope="col" className="rm-axis" data-axis-cell>
							<AxisHead axis={axis} onOpen={onOpen} />
						</th>
					</tr>
				</thead>
				<tbody>
					{model.rows.map((row) => (
						<TimelineRow key={`${row.kind}/${row.key}`} row={row} axis={axis} narrow={narrow} onToggle={onToggle} onOpen={onOpen} />
					))}
				</tbody>
			</table>
		</div>
	);
}
