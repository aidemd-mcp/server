import type { AvailableRoadmap } from "@/types/index.js";
import type { TimelineModel } from "@/observer/page/types/index.js";

/**
 * What the roadmap's epic and sprint menus offer: the epics in the read's order (an unreadable
 * note by its slug), whether the No epic row exists, and every sprint name the rows hold, once, in
 * the order they first appear.
 */
export default function buildOptions({ result }: { result: AvailableRoadmap }): TimelineModel["options"] {
	const names = [...result.rows.flatMap((row) => row.sprints), ...result.noEpic].map((sprint) => sprint.name);
	return {
		epics: result.rows.map(({ epic }) => ({ slug: epic.slug, title: epic.state === "readable" ? epic.title : epic.slug })),
		hasNoEpic: result.noEpic.length > 0,
		sprints: [...new Set(names)],
	};
}
