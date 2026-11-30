import type { TaskFolderId } from "@/service/observer/kanban/types/index.js";
import type { FixtureTask } from "@/observer/seedFixtures/types/index.js";

/** One board task from named fields, so a call site reads as the task it describes; a planning field left out stays off the task. */
export default function task({
	column,
	title,
	slug,
	priority,
	type,
	sprint,
	epic,
	blockedBy,
}: {
	column: TaskFolderId;
	title: string;
	slug: string;
	priority: FixtureTask["priority"];
	type: string;
	sprint?: string;
	epic?: string;
	blockedBy?: string[];
}): FixtureTask {
	return {
		column,
		slug,
		title,
		priority,
		type,
		...(sprint === undefined ? {} : { sprint }),
		...(epic === undefined ? {} : { epic }),
		...(blockedBy === undefined ? {} : { blockedBy }),
	};
}
