import Icon from "@/observer/page/shared/Icon/index.js";
import type { IconName } from "@/observer/page/types/index.js";

/** Class, glyph and word per marked approval: Proposed (soft amber, gate), Approval unreadable (red, cross), so neither rests on colour alone. */
const LOOK: Record<"proposed" | "unreadable", { className: string; icon: IconName; word: string }> = {
	proposed: { className: "av-badge warn", icon: "gate", word: "Proposed" },
	unreadable: { className: "av-badge danger", icon: "fail", word: "Approval unreadable" },
};

/** The badge a module's intent spec earns while it is not approved: proposed, or approval the observer could not read. */
export default function ApprovalBadge({ approval }: { approval: "proposed" | "unreadable" }) {
	const look = LOOK[approval];
	return (
		<span className={look.className}>
			<Icon name={look.icon} />
			{look.word}
		</span>
	);
}
