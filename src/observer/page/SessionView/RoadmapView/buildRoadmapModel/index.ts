import type { AvailableRoadmap, RoadmapSection } from "@/types/index.js";
import type { RoadmapModel, RoadmapSectionModel } from "@/observer/page/types/index.js";
import buildPlanningTaskRow from "@/observer/page/SessionView/buildPlanningTaskRow/index.js";
import buildRoadmapEntry from "./buildRoadmapEntry/index.js";

function buildSection({ section }: { section: RoadmapSection }): RoadmapSectionModel {
	const { epic } = section;
	const common = {
		badge: section.ranked ? null : ("Not ranked" as const),
		entries: section.entries.map((entry) => buildRoadmapEntry({ entry })),
		unranked: section.unranked.map((task) => buildPlanningTaskRow({ task })),
	};
	if (epic.state === "missing") return { slug: epic.slug, heading: `${epic.slug} (no epic note)`, progress: null, target: null, ...common };
	const progress = `${epic.done}/${epic.total}`;
	if (epic.state === "unreadable") return { slug: epic.slug, heading: epic.slug, progress, target: null, ...common };
	return { slug: epic.slug, heading: epic.title, progress, target: epic.target === undefined ? null : `Target ${epic.target}`, ...common };
}

/**
 * The Roadmap view's model: one block per epic section in the roadmap's order (title, `<done>/<total>`,
 * target; an epic with no note reads `<slug> (no epic note)`; an open epic the roadmap does not rank is
 * marked `Not ranked`), its entries numbered by rank, then its unranked rows; then the Unplanned entries
 * and the tasks with no epic that the roadmap does not name.
 */
export default function buildRoadmapModel({ result }: { result: AvailableRoadmap }): RoadmapModel {
	return {
		sections: result.sections.map((section) => buildSection({ section })),
		unplanned: result.unplanned.map((entry) => buildRoadmapEntry({ entry })),
		unrankedUnplanned: result.unrankedUnplanned.map((task) => buildPlanningTaskRow({ task })),
	};
}
