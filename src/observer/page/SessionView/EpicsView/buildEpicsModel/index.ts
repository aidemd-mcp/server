import type { AvailableEpics } from "@/types/index.js";
import type { EpicRowModel, EpicsModel } from "@/observer/page/types/index.js";
import buildPlanningTaskRow from "@/observer/page/SessionView/buildPlanningTaskRow/index.js";

const STATUS_WORDS = { open: "Open", done: "Done", unknown: "Unknown status" } as const;

/**
 * The Epics view's model: one row per epic in the order the read gave them (title or slug, goal,
 * status `Open` / `Done` / `Unknown status`, `Target <date>` when set, `<done>/<total> done`); an
 * epic note that could not be read is a row with its reason; the tasks naming an epic that has no
 * readable note follow as their own list (empty when none).
 */
export default function buildEpicsModel({ result }: { result: AvailableEpics }): EpicsModel {
	const rows = result.epics.map((epic): EpicRowModel => {
		if (epic.state === "unreadable") return { kind: "unreadable", slug: epic.slug, reason: epic.reason };
		return {
			kind: "epic",
			slug: epic.slug,
			title: epic.title,
			goal: epic.goal ?? null,
			status: STATUS_WORDS[epic.status],
			target: epic.target === undefined ? null : `Target ${epic.target}`,
			progress: `${epic.done}/${epic.total} done`,
		};
	});
	return { rows, unknownEpic: result.unknownEpic.map((task) => buildPlanningTaskRow({ task })) };
}
