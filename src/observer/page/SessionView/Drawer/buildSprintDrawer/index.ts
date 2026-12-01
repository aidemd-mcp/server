import type { SprintGroup, SprintResult } from "@/types/index.js";
import type { DrawerBlockModel, DrawerModel } from "@/observer/page/types/index.js";
import formatSprintDates from "@/observer/page/SessionView/buildBoardModel/buildToolbar/formatSprintDates/index.js";
import describeStatus from "@/observer/page/SessionView/RoadmapView/buildTimeline/shared/describeStatus/index.js";
import buildNoticeBlock from "./buildNoticeBlock/index.js";
import buildTaskItem from "./buildTaskItem/index.js";
import orderGroups from "./orderGroups/index.js";

/** What a sprint that cannot be listed says, in one sentence. */
function noticeText({ result, name }: { result: Exclude<SprintResult, { state: "available" }>; name: string }): string {
	if (result.state === "not-found") return `No sprint note is named ${name}.`;
	if (result.state === "refused") return `This sprint cannot be shown: ${result.detail}`;
	const sentence = result.detail.charAt(0).toUpperCase() + result.detail.slice(1);
	return `${sentence}${sentence.endsWith(".") ? "" : "."} ${result.hint}`;
}

/**
 * One group's block: headed by the epic's title (its slug when unreadable, `No epic` for none), `<done>/<total>` of its tasks in the badge.
 * Under `No epic`, a task whose note names an epic with no note keeps that slug as its epic badge.
 */
function buildGroupBlock({ group }: { group: SprintGroup }): DrawerBlockModel {
	const heading = group.epic === null ? "No epic" : group.epic.state === "readable" ? group.epic.title : group.epic.slug;
	const done = group.tasks.filter(({ task }) => task.column === "done" || task.column === "archive").length;
	return {
		heading,
		icon: "task",
		badge: { text: `${done}/${group.tasks.length}`, tone: "outline" },
		type: "tasks",
		items: group.tasks.map((entry) => buildTaskItem({ entry, keepEpic: group.epic === null })),
	};
}

/**
 * A sprint's details: kind `Sprint`, its name as the title, a `Sprint` block (Status, Dates, Goal and,
 * for a note that could not be read, Note with the reason), then one block of task rows per epic with
 * a task in it, the epic the viewer came from first (`epic`: its slug, `null` for No epic, `undefined`
 * for none) and No epic last. A sprint note that does not exist, a refused read and an unavailable
 * board are one calm text block; a sprint no task names keeps its Sprint block and adds one.
 */
export default function buildSprintDrawer({ result, name, epic }: { result: SprintResult; name: string; epic: string | null | undefined }): DrawerModel {
	const head = { kind: "Sprint", title: name, titleMono: false, meta: null };
	if (result.state !== "available") return { ...head, blocks: [buildNoticeBlock({ text: noticeText({ result, name }) })] };

	const { sprint } = result;
	const dates = formatSprintDates({ start: sprint.start, end: sprint.end });
	const rows = [
		{ key: "Status", value: describeStatus({ kind: "sprint", status: sprint.status }).word, mono: false },
		...(dates === null ? [] : [{ key: "Dates", value: dates, mono: false }]),
		...(sprint.goal === undefined ? [] : [{ key: "Goal", value: sprint.goal, mono: false }]),
		...(sprint.unreadable === undefined ? [] : [{ key: "Note", value: sprint.unreadable, mono: false }]),
	];
	const blocks: DrawerBlockModel[] = [{ heading: "Sprint", icon: "flag", badge: null, type: "kv", rows }];
	if (result.groups.length === 0) blocks.push(buildNoticeBlock({ text: "No task names this sprint yet." }));
	for (const group of orderGroups({ groups: result.groups, epic })) blocks.push(buildGroupBlock({ group }));
	return { ...head, blocks };
}
