import type { DerivedEpicStatus, SprintStatus } from "@/types/index.js";
import type { TimelineTone } from "@/observer/page/types/index.js";

const EPIC_WORDS: Record<DerivedEpicStatus, { word: string; tone: TimelineTone }> = {
	backlog: { word: "Backlog", tone: "backlog" },
	"in-progress": { word: "In Progress", tone: "progress" },
	done: { word: "Done", tone: "done" },
};

const SPRINT_WORDS: Record<SprintStatus | "unknown", { word: string; tone: TimelineTone }> = {
	planned: { word: "Planned", tone: "planned" },
	active: { word: "Active", tone: "active" },
	closed: { word: "Closed", tone: "closed" },
	unknown: { word: "Unknown status", tone: "unknown" },
};

/** The word and tone of an epic's derived status or a sprint's status; the colour never stands without the word. */
export default function describeStatus(
	input: { kind: "epic"; status: DerivedEpicStatus } | { kind: "sprint"; status: SprintStatus | "unknown" },
): { word: string; tone: TimelineTone } {
	return input.kind === "epic" ? EPIC_WORDS[input.status] : SPRINT_WORDS[input.status];
}
