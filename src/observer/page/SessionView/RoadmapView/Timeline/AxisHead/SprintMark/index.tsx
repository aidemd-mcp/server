import type { DrawerItem, TimelineLabel } from "@/observer/page/types/index.js";

/**
 * One dated sprint's mark under the axis ticks: a real button named by its `label` (`name, status,
 * start to end`), with the sprint's name drawn inside only where it fits whole (the style decides,
 * by wrapping, so a name never shows cut). Beside it, hidden from assistive technology because the
 * button already carries the words, is the tip that the style shows on hover or keyboard focus: an
 * empty spacer that pushes the text to the mark's left edge, then the `name, start – end` text. A
 * click, a tap or Enter opens the sprint with no epic and does nothing else. `top` and `height`
 * place the mark in its lane; the first lane (`top` equal to the ticks' height) is the one a phone
 * reaches up from.
 */
export default function SprintMark({
	label,
	top,
	height,
	first,
	onOpen,
}: {
	label: TimelineLabel;
	top: number;
	height: number;
	first: boolean;
	onOpen(item: DrawerItem): void;
}) {
	return (
		<span className="rm-mark">
			<button
				type="button"
				className={first ? "rm-label top" : "rm-label"}
				aria-label={label.label}
				style={{ left: label.left, width: label.width, top, height }}
				onClick={() => onOpen({ kind: "sprint", name: label.name })}
			>
				<span className="rm-fit">
					<span className="rm-labelname">{label.name}</span>
				</span>
			</button>
			<span className="rm-tip" aria-hidden="true">
				<span style={{ flexBasis: label.left }} />
				<span className="rm-tiptext">{label.tip}</span>
			</span>
		</span>
	);
}
