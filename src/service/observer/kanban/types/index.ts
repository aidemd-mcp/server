/** The on-disk column folder names of a project's board (brain kanban guide, `kanban/kanban.md`). */
export type BoardColumnId = "backlog" | "todo" | "in-progress" | "in-review" | "done";

/** What the newest session reported that the board needs: its kanban tag. Missing when not reported. */
export interface ReportedLocation {
	/** The project's kanban tag the session reported. */
	kanbanTag?: string;
}

/** Answer when the board cannot be located: the observer renders the reason, detail and hint. */
export interface BoardUnavailable {
	state: "unavailable";
	/**
	 * Why the board is unavailable. Each reason names the locating step that
	 * failed (observer brief commitment 110):
	 * - `no-brain-config`: the project has no `.aide/config/brain.aide` (`parseBrainAide` kind `missing`).
	 * - `brain-config-unreadable`: the config cannot be read (kind `unreadable`, `malformed-frontmatter` or `malformed-body`).
	 * - `no-kanban-field`: the config declares no `kanban` field, or its `kanban.path` is not filled in yet.
	 * - `kanban-field-malformed`: the `kanban` field is present but faulty (other than its source).
	 * - `unsupported-source`: `kanban.source` names a board kind other than `folder`.
	 * - `kanban-folder-missing`: the kanban folder is not an absolute path or is not a folder that exists.
	 * - `no-kanban-tag`: no session has reported a kanban tag.
	 * - `board-folder-missing`: the tag is not a single folder name, or its folder inside the kanban folder is missing.
	 *
	 * `board-read-failed` is set by a caller whose call to `board/read` threw (it
	 * violates this module's never-throw contract), with the error in `detail`, so
	 * the page never shows a folder as missing when the read itself broke.
	 */
	reason:
		| "no-kanban-tag"
		| "board-folder-missing"
		| "board-read-failed"
		| "no-brain-config"
		| "brain-config-unreadable"
		| "no-kanban-field"
		| "kanban-field-malformed"
		| "unsupported-source"
		| "kanban-folder-missing";
	/** Names the path or value that was checked. */
	detail: string;
	/** What the user can do about it: the reason's text from `shared/boardHints`. */
	hint: string;
}

/** The sprint layout's four board columns: every column folder except `backlog`, which sits beside the board. */
export type SprintColumnId = Exclude<BoardColumnId, "backlog">;

/** Every folder a task note can sit in: the board's column folders plus `archive`. */
export type TaskFolderId = BoardColumnId | "archive";

/** Which on-disk format a board uses: `sprint` when it has a `sprints/` folder, else `legacy`. */
export type BoardLayout = "sprint" | "legacy";

/** A flag the reader puts on a task it shows: why the task is out of the ordinary in the view it appears in. */
export type TaskMark = "out-of-sprint" | "duplicated" | "unknown-sprint" | "unknown-epic" | "unranked" | "above-blocker";

/** One task on the board: either parsed from its note, or marked unreadable. */
export type BoardTask =
	| {
			state: "readable";
			/** The note's file name without `.md`. */
			slug: string;
			/** The task folder the note sits in. */
			column: TaskFolderId;
			/** The first `# ` heading of the note, else the slug. */
			title: string;
			/** The frontmatter priority; p2 when absent or unknown. */
			priority: "p0" | "p1" | "p2" | "p3";
			/** The frontmatter `type`, when a non-empty string. */
			type?: string;
			/** The frontmatter `tags` as strings. */
			tags: string[];
			/** The frontmatter `updated` as a string, when present. */
			updated?: string;
			/** True when the session record's `## Kanban` section names this slug. */
			inSession: boolean;
			/** The frontmatter `sprint`: the name of the sprint the task is tagged with, when a non-empty string. */
			sprint?: string;
			/** The frontmatter `epic`: the slug of the epic the task belongs to, when a non-empty string. */
			epic?: string;
			/** The frontmatter `blocked-by`: slugs of tasks that must finish first; absent when empty. */
			blockedBy?: string[];
			/** The frontmatter `related`: slugs of related tasks; absent when empty. */
			related?: string[];
			/** The frontmatter `target`: the date or text the task aims at, dates rendered `YYYY-MM-DD`. */
			target?: string;
			/** Why the task is out of the ordinary in the view it appears in; absent when none. */
			marks?: TaskMark[];
	  }
	| {
			state: "unreadable";
			/** The note's file name without `.md`. */
			slug: string;
			/** The task folder the note sits in. */
			column: TaskFolderId;
			/** Why the note could not be parsed or read. */
			reason: string;
			/** True when the session record's `## Kanban` section names this slug. */
			inSession: boolean;
			/** Why the task is out of the ordinary in the view it appears in; absent when none. */
			marks?: TaskMark[];
	  };

/** One column of the board with its tasks. */
export interface BoardColumn {
	id: BoardColumnId;
	label: "Backlog" | "Todo" | "In Progress" | "In Review" | "Done";
	tasks: BoardTask[];
}

/** The lifecycle a sprint note's `status` names. */
export type SprintStatus = "planned" | "active" | "closed";

/** One sprint note read from `sprints/`: its frontmatter, or why it could not be read. */
export type SprintNote =
	| {
			state: "readable";
			/** The note's file name without `.md`: the name tasks tag themselves with. */
			name: string;
			/** The frontmatter `goal`, when a string. */
			goal?: string;
			/** The frontmatter `start`, dates rendered `YYYY-MM-DD`. */
			start?: string;
			/** The frontmatter `end`, dates rendered `YYYY-MM-DD`. */
			end?: string;
			/** The frontmatter `status`; `unknown` when absent or not a `SprintStatus`. */
			status: SprintStatus | "unknown";
	  }
	| {
			state: "unreadable";
			/** The note's file name without `.md`. */
			name: string;
			/** Why the note could not be read or parsed. */
			reason: string;
	  };

/** A sprint as the board and the backlog show it. */
export interface SprintSummary {
	name: string;
	goal?: string;
	start?: string;
	end?: string;
}

/** The sprint a sprint board shows: the one active sprint, none (with the next planned one), or a conflict of several. */
export type BoardSprint =
	| { state: "active"; sprint: SprintSummary }
	| { state: "none"; next: SprintSummary | null }
	| { state: "conflict"; active: SprintSummary[] };

/** A located board in the sprint layout: four columns, in `SPRINT_COLUMNS` order, and the sprint they show. */
export interface SprintBoard {
	state: "available";
	/** The project's kanban tag. */
	kanbanTag: string;
	/** Absolute path of the project's board folder. */
	boardFolder: string;
	columns: BoardColumn[];
	layout: "sprint";
	sprint: BoardSprint;
}

/** A located board in the old layout: five columns, in `BOARD_COLUMNS` order, and the hint to migrate. */
export interface LegacyBoard {
	state: "available";
	/** The project's kanban tag. */
	kanbanTag: string;
	/** Absolute path of the project's board folder. */
	boardFolder: string;
	columns: BoardColumn[];
	layout: "legacy";
	/** What the user can do about the old layout: the text of `shared/migrateHint`. */
	hint: string;
}

/** A located board, by layout. */
export type Board = SprintBoard | LegacyBoard;

/** Result of reading the board. */
export type BoardResult = Board | BoardUnavailable;

/** Result of reading one task. */
export type TaskReadResult =
	| {
			state: "found";
			slug: string;
			column: TaskFolderId;
			/** The note's full text exactly as stored. */
			markdown: string;
			task: BoardTask;
	  }
	| { state: "not-found"; slug: string }
	| { state: "refused"; slug: string; detail: string }
	| BoardUnavailable;

/** Answer of a planning read on a board still in the old layout: not an error, with what to do about it. */
export interface KanbanNotSetUp {
	state: "not-set-up";
	/** What the user can do about it: the text of `shared/migrateHint`. */
	hint: string;
}

/** The lifecycle an epic note's `status` names. */
export type EpicStatus = "open" | "done";

/** One epic note read from `epics/`: its frontmatter, or why it could not be read. */
export type EpicNote =
	| {
			state: "readable";
			/** The note's file name without `.md`: the slug tasks name in their `epic` field. */
			slug: string;
			/** The frontmatter `title`, else the slug. */
			title: string;
			/** The frontmatter `goal`, when a string. */
			goal?: string;
			/** The frontmatter `target`, dates rendered `YYYY-MM-DD`. */
			target?: string;
			/** The frontmatter `status`; `unknown` when absent or not an `EpicStatus`. */
			status: EpicStatus | "unknown";
	  }
	| {
			state: "unreadable";
			/** The note's file name without `.md`. */
			slug: string;
			/** Why the note could not be read or parsed. */
			reason: string;
	  };

/** An epic note with its derived counts: `total` tasks name it, `done` of them sit in `done/` or `archive/`. */
export type EpicEntry = EpicNote & { done: number; total: number };

/** The backlog tasks of one planned or active sprint. */
export interface BacklogGroup {
	sprint: SprintSummary & { status: "planned" | "active" };
	tasks: BoardTask[];
}

/** The backlog, read on request: grouped by the sprint each task is tagged with. */
export interface AvailableBacklog {
	state: "available";
	kanbanTag: string;
	groups: BacklogGroup[];
	/** Tasks tagged with a sprint that has no planned or active note. */
	unknownSprint: BoardTask[];
	/** Tasks tagged with no sprint. */
	unassigned: BoardTask[];
	/** Sprint notes that could not be read, with why. */
	unreadableSprints: { name: string; reason: string }[];
}

/** Result of the backlog read. */
export type BacklogResult = AvailableBacklog | KanbanNotSetUp | BoardUnavailable;

/** The epics, read on request: each with its derived done count. */
export interface AvailableEpics {
	state: "available";
	kanbanTag: string;
	epics: EpicEntry[];
	/** Tasks naming an epic that has no readable note. */
	unknownEpic: BoardTask[];
}

/** Result of the epics read. */
export type EpicsResult = AvailableEpics | KanbanNotSetUp | BoardUnavailable;

/** One line of a roadmap list: a resolved task with its relations, or a link naming no task. */
export type RoadmapEntry =
	| { kind: "task"; rank: number; task: BoardTask; blocks: string[]; aboveBlockers: string[] }
	| { kind: "missing"; rank: number; slug: string };

/** One epic's section of the roadmap: its ranked entries and the epic's tasks the roadmap does not list. */
export interface RoadmapSection {
	epic: EpicEntry | { state: "missing"; slug: string };
	/** False for an open epic the roadmap has no section for. */
	ranked: boolean;
	entries: RoadmapEntry[];
	unranked: BoardTask[];
}

/** The ranked roadmap, read on request. */
export interface AvailableRoadmap {
	state: "available";
	kanbanTag: string;
	sections: RoadmapSection[];
	/** The roadmap's Unplanned list. */
	unplanned: RoadmapEntry[];
	/** Tasks with no epic that the Unplanned list does not name. */
	unrankedUnplanned: BoardTask[];
}

/** Result of the roadmap read. */
export type RoadmapResult =
	| AvailableRoadmap
	| { state: "no-roadmap"; kanbanTag: string; detail: string }
	| KanbanNotSetUp
	| BoardUnavailable;

/** What `parseRoadmap` reads out of `roadmap.md`: epic sections and the Unplanned list, each a list of task slugs in order. Internal. */
export interface ParsedRoadmap {
	sections: { epicSlug: string; entries: string[] }[];
	unplanned: string[];
}

/** A sprint-layout board located and ready to read: what every planning read starts from. Internal. */
export interface OpenedSprintBoard {
	state: "sprint";
	boardFolder: string;
	kanbanTag: string;
	/** The session record's `## Kanban` section text. */
	sessionKanban: string;
}
