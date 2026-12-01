import type { DrawerItem, TimelineAxis } from "@/observer/page/types/index.js";
import SprintMark from "./SprintMark/index.js";

/** The height of the major and the minor tick rows, and of each lane of sprint marks (px; the `.rm-` rules draw to these). */
const TICK_ROW = 24;
const LANE = 24;

/**
 * The header of the axis column: the major ticks (months or years) over the minor ticks, then the
 * sprint marks, each in its lane, and today's line. A mark is a button that opens the sprint
 * through `onOpen`, keyed by the sprint's name alone so a scale change or a re-read keeps its
 * focus; it shows its name only where the name fits whole, and a tip with the name and dates on
 * hover or focus. The head is `48 + 24 per lane` tall whatever the names.
 */
export default function AxisHead({ axis, onOpen }: { axis: TimelineAxis; onOpen(item: DrawerItem): void }) {
	return (
		<div className="rm-head" style={{ width: axis.width, height: TICK_ROW * 2 + axis.lanes * LANE }}>
			{axis.major.map((tick) => (
				<span key={tick.key} className="rm-tick major" style={{ left: tick.left, width: tick.width, height: TICK_ROW }}>
					{tick.label}
				</span>
			))}
			{axis.minor.map((tick) => (
				<span key={tick.key} className="rm-tick minor" style={{ left: tick.left, width: tick.width, top: TICK_ROW, height: TICK_ROW }}>
					{tick.label}
				</span>
			))}
			{axis.labels.map((label) => (
				<SprintMark
					key={label.name}
					label={label}
					top={TICK_ROW * 2 + label.lane * LANE}
					height={LANE}
					first={label.lane === 0}
					onOpen={onOpen}
				/>
			))}
			<span className="rm-today" style={{ left: axis.todayLeft }} aria-hidden="true" />
		</div>
	);
}
