import type { BacklogOtherSprint } from "@/types/index.js";

/**
 * The badge of an other-sprint group, saying why the sprint is not listed as planned or active:
 * `Closed`, `No such sprint` (the name has no note), `Unknown status`, or, for a note that could not
 * be read, the reason `unreadableSprints` gives for that name.
 */
export default function describeSprint({
	reason,
	name,
	unreadableSprints,
}: {
	reason: BacklogOtherSprint["reason"];
	name: string;
	unreadableSprints: { name: string; reason: string }[];
}): string {
	if (reason === "closed") return "Closed";
	if (reason === "missing") return "No such sprint";
	if (reason === "unknown-status") return "Unknown status";
	return unreadableSprints.find((sprint) => sprint.name === name)?.reason ?? "Unreadable sprint note";
}
