import type { Blocker } from "../types/index.js";

const WORDING: Readonly<Record<Exclude<Blocker["why"], "approval-unreadable">, string>> = {
	plan: "is a plan",
	brief: "is a brief",
	todo: "is a todo list",
	"not-a-spec": "is not an intent spec",
	link: "is a link",
	unreadable: "cannot be read",
	"unknown-type": "is of a kind that cannot be told",
	"hidden-folder": "is a hidden folder",
	"build-or-dependency": "is a build or dependency entry",
	approved: "is approved",
	"no-approval": "records no approval, which counts as approved",
};

const EPHEMERAL_HINT =
	"To clear a plan, brief or todo list first: set it to abandoned with aide_frontmatter unless it is already completed or abandoned, then remove it with aide_cleanup; a brief goes with its plan.";

/** One sentence for one blocker. */
function describeBlocker({ path, why }: Blocker): string {
	if (why === "approval-unreadable") return `the approval of ${path} cannot be read`;
	return `${path} ${WORDING[why]}`;
}

/**
 * The one wording of what stands in the way of a move or a delete, so both tools
 * say it the same way. One line per blocker, in order; with a plan, brief or todo
 * list among them, one closing line on how to clear them. Pure.
 */
export default function describeBlockers({ blockers }: { blockers: Blocker[] }): string[] {
	const lines = blockers.map(describeBlocker);
	const hasEphemeral = blockers.some(({ why }) => why === "plan" || why === "brief" || why === "todo");
	return hasEphemeral ? [...lines, EPHEMERAL_HINT] : lines;
}
