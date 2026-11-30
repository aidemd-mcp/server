import type { RoadmapEntry } from "@/types/index.js";
import type { RoadmapEntryModel, RoadmapRelationModel } from "@/observer/page/types/index.js";
import FOLDER_LABELS from "@/service/observer/kanban/shared/folderLabels/index.js";
import buildPlanningTaskRow from "@/observer/page/SessionView/buildPlanningTaskRow/index.js";

/**
 * One roadmap line: a task with its rank, its folder's label, its target (`Target <date>`, readable
 * notes only), its relations (`Blocked by`, `Blocks`, `Related`, each only when it names a slug) and
 * chips; a link that names no task keeps its rank and reads `<slug> — missing`.
 */
export default function buildRoadmapEntry({ entry }: { entry: RoadmapEntry }): RoadmapEntryModel {
	if (entry.kind === "missing") return { kind: "missing", rank: entry.rank, slug: entry.slug, text: `${entry.slug} — missing` };
	const { task, blocks, aboveBlockers, rank } = entry;
	const candidates: RoadmapRelationModel[] = [
		{ label: "Blocked by", slugs: task.state === "readable" ? (task.blockedBy ?? []) : [] },
		{ label: "Blocks", slugs: blocks },
		{ label: "Related", slugs: task.state === "readable" ? (task.related ?? []) : [] },
	];
	return {
		kind: "task",
		rank,
		task: buildPlanningTaskRow({ task, aboveBlockers }),
		state: FOLDER_LABELS[task.column],
		target: task.state === "readable" && task.target !== undefined ? `Target ${task.target}` : null,
		relations: candidates.filter(({ slugs }) => slugs.length > 0),
	};
}
