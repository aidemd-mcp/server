import type { DrawerBlockModel } from "@/observer/page/types/index.js";

/** One calm sentence as the drawer's text block, headed `Sprint`: how a sprint says there is nothing to list, or why. */
export default function buildNoticeBlock({ text }: { text: string }): DrawerBlockModel {
	return { heading: "Sprint", icon: "flag", badge: null, type: "text", paras: [text] };
}
