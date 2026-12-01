import { useState, type ReactNode } from "react";
import Icon from "@/observer/page/shared/Icon/index.js";

/**
 * The phone's one `View` button: `View (n)` when `active` filters narrow the view, `aria-expanded`,
 * showing its children (the view's controls) as a block under it in the page flow. The button is at
 * least 44px tall (the `.av-sheet` rules).
 */
export default function ViewSheet({ active, children }: { active: number; children: ReactNode }) {
	const [open, setOpen] = useState(false);
	return (
		<div className="av-sheet">
			<button type="button" className="av-btn" aria-expanded={open} onClick={() => setOpen(!open)}>
				{active > 0 ? `View (${active})` : "View"}
				<Icon name="chev-d" />
			</button>
			{open && <div className="av-sheet-body">{children}</div>}
		</div>
	);
}
