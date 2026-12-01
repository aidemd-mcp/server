import type { SprintGroup } from "@/types/index.js";

/**
 * A sprint's groups in the order its details list them: the epic the viewer came from first (`null`
 * meaning the No epic group, `undefined` none), then the rest in the order the read gave, with the No
 * epic group last. An epic the sprint has no group for changes nothing. Pure; does not mutate its input.
 */
export default function orderGroups({ groups, epic }: { groups: SprintGroup[]; epic: string | null | undefined }): SprintGroup[] {
	const key = (group: SprintGroup): string | null => (group.epic === null ? null : group.epic.slug);
	const clicked = epic === undefined ? [] : groups.filter((group) => key(group) === epic);
	const rest = groups.filter((group) => !clicked.includes(group));
	return [...clicked, ...rest.filter((group) => group.epic !== null), ...rest.filter((group) => group.epic === null)];
}
