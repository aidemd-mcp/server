import type {
	ApiResponse,
	HeldSession,
	ProjectListing,
	ProjectView,
	SessionListing,
} from "@/observer/types/index.js";
import type {
	AlignmentValue,
	BacklogResult,
	BoardColumnId,
	EpicsResult,
	RoadmapResult,
	BoardTask,
	ObserverEvent,
	RailPhase,
	SessionLiveness,
	SessionRecord,
	SpecApproval,
	Status,
	TaskFolderId,
	WaitingFile,
	WorkStatus,
} from "@/types/index.js";

/** The `ApiResponse` envelope the observer sends, re-exported so page code names it from one place. */
export type { ApiResponse };

/** The session view's tabs; `history` is the phone-only one (on desktop it shows the tree beside the history panel). */
export type SessionTab = "tree" | "plans" | "board" | "record" | "sessions" | "history";

/** What the board area shows, as a link carries it (`?view=`): the board itself or one of the read-only planning views. */
export type BoardView = "board" | "backlog" | "epics" | "roadmap";

/** What the drawer shows, as a link carries it (`?item=`). */
export type DrawerItem =
	| { kind: "module"; folder: string }
	| { kind: "task"; slug: string }
	| { kind: "file"; path: string }
	| { kind: "event"; sessionId: string; seq: number };

/** A page URL that opens Home. */
export type HomeRoute = { kind: "home"; token: string };

/** A page URL that opens one session's view, on one tab, with or without a detail open. */
export type SessionRoute = {
	kind: "session";
	token: string;
	projectKey: string;
	sessionId: string;
	tab: SessionTab;
	/** The board area's view; `board` when the link names none. */
	view: BoardView;
	item: DrawerItem | null;
};

/** What the address bar asks for; `invalid` is any address the page cannot serve, including one with no token. */
export type PageRoute = HomeRoute | SessionRoute | { kind: "invalid" };

/** What `buildHref` writes a page link from: Home, or a session with its optional tab and detail. */
export type HrefTarget = { token: string } & (
	| { kind: "home" }
	| { kind: "session"; projectKey: string; sessionId: string; tab?: SessionTab; view?: BoardView; item?: DrawerItem | null }
);

/** The page theme. */
export type Theme = "dark" | "light";

/** What `ThemeRoot` hands every screen below it: the current theme and the toggle. */
export type ThemeContextValue = { theme: Theme; toggle(): void };

/** One block of the page's small markdown: a paragraph, a bulleted or numbered list, a fenced code block, a heading or a pipe table. */
export type MarkdownBlock =
	| { type: "p"; text: string }
	| { type: "ul" | "ol"; items: MarkdownListItem[] }
	| { type: "code"; text: string }
	| { type: "h"; level: number; text: string }
	| { type: "table"; head: string[]; align: TableAlign[]; rows: string[][] };

/** One list item: its first paragraph's text (a `[ ]` / `[x]` marker kept) and the blocks indented under it — nested lists, later paragraphs, code. */
export type MarkdownListItem = { text: string; blocks: MarkdownBlock[] };

/** Which way a resize handle's drag or arrow key makes its area bigger: a handle on an area's left edge grows it to the left. */
export type ResizeGrow = "left" | "right" | "up" | "down";

/** A table column's alignment from its delimiter row (`:--`, `--:`, `:-:`), or null when it sets none. */
export type TableAlign = "left" | "right" | "center" | null;

/** One run of inline markdown: plain text, `**bold**`, or `` `code` ``. */
export type InlineNode = { type: "text" | "bold" | "code"; text: string };

/** What a session row prints besides its raw counts: the start label, the span, the task line and the liveness badge. */
export type SessionRowDescription = {
	startLabel: string;
	duration: string;
	task: string | null;
	ended: boolean;
	live: boolean;
	badge: { className: "run" | "wait" | "neutral"; icon: IconName; word: string };
};

/** Where a fetch stands: still loading, the data, or the observer's message. */
export type Fetched<T> = { state: "loading" } | { state: "ready"; data: T } | { state: "error"; message: string };

/** What any one planning read (backlog, epics or roadmap) gives back. */
export type PlanningData = BacklogResult | EpicsResult | RoadmapResult;

/**
 * Where the selected planning view's read stands. `idle` is the board (nothing is fetched); `ready`
 * keeps its last data while `refreshing`; `error` keeps the last data it had, or null when it never had any.
 */
export type PlanningState =
	| { state: "idle" }
	| { state: "loading" }
	| { state: "ready"; data: PlanningData; refreshing: boolean }
	| { state: "error"; message: string; data: PlanningData | null };

/** The connection pill's three states. */
export type ConnState = "live" | "idle" | "recon";

/** The handoff's icon names (`.ic.i-<name>` in viewer.css). */
export type IconName =
	| "run"
	| "wait"
	| "done"
	| "check"
	| "fail"
	| "issues"
	| "todo"
	| "chev-r"
	| "chev-d"
	| "sun"
	| "moon"
	| "trash"
	| "file"
	| "files"
	| "commit"
	| "prompt"
	| "task"
	| "flag"
	| "gate"
	| "error"
	| "tag"
	| "power"
	| "reconnect"
	| "unlink"
	| "folder"
	| "folder-off"
	| "search"
	| "close"
	| "clock"
	| "loop"
	| "step"
	| "move"
	| "cloud-off"
	| "pin"
	| "list"
	| "tree"
	| "board"
	| "doc"
	| "history"
	| "sessions"
	| "idle"
	| "eye";

/** What an API call gives back: the data, or the status and the observer's message. Never thrown. */
export type ApiResult<T> =
	| { ok: true; data: T }
	| { ok: false; status: number; message: string; details?: string };

/** Where the live stream stands. */
export type ConnectionState = "connecting" | "live" | "reconnecting" | "not-found" | "unauthorized";

/** One frame of the observer's stream, parsed. */
export type StreamFrame =
	| { name: "snapshot"; data: { sessions: HeldSession[] } }
	| { name: "aide-event"; data: { projectKey: string; event: ObserverEvent } }
	| { name: "status"; data: { projectKey: string; view: ProjectView } }
	| { name: "sessions"; data: { projectKey: string; sessions: SessionListing[] } }
	| { name: "projects"; data: { projects: ProjectListing[] } };

/** The slice of `EventSource` the page's stream connection uses, so tests can stand in a fake. */
export type StreamSource = {
	onopen: ((event: Event) => void) | null;
	onerror: ((event: Event) => void) | null;
	addEventListener(name: string, listener: (event: { data: string }) => void): void;
	close(): void;
};

/** What the stream reducer takes: a frame, or a change of connection. */
export type StreamAction = StreamFrame | { name: "connection"; state: ConnectionState };

/** Everything the page holds from the stream. */
export type StreamState = {
	connection: ConnectionState;
	held: HeldSession[];
	views: Record<string, ProjectView>;
	listings: Record<string, SessionListing[]>;
	projects: ProjectListing[] | null;
};

/** One tree node that holds at least one AIDE file, with each file's reported status; file fields are project-relative paths. */
export type ModuleRow = {
	folder: string;
	label: string;
	description: string | null;
	alignment: AlignmentValue | null;
	/** The intent spec's approval, malformed or not; absent when the module has no intent spec. */
	approval?: SpecApproval;
	intentFile: string | null;
	brief: string | null;
	plan: { file: string; status: WorkStatus | "unset"; done: number; total: number } | null;
	todo: { file: string; open: number; total: number } | null;
	research: string | null;
	malformed: string[];
};

/** What an intent spec says about the module's alignment; a module with no readable intent spec has none. */
export type TreeAlignment = "aligned" | "unreviewed" | "misaligned";

/** The tone of a file chip: the handoff's `av-chip` modifiers; `""` is the plain chip. */
export type ChipTone = "" | "warn" | "run" | "done" | "muted" | "danger";

/** One file chip under a tree node (`brief`, `plan · approved 3/9`, `todo 2 open of 4`), its key and value already worded. */
export type FileChipModel = {
	kind: "spec" | "brief" | "research" | "plan" | "todo" | "session";
	tone: ChipTone;
	icon: IconName;
	key: string;
	value: string | null;
	/** The project-relative file the chip stands for. */
	file: string;
};

/** One module of the intent tree as drawn: its path, spec facts, chips, and where it stands under the current collapse. */
export type TreeNodeModel = {
	folder: string;
	/** What the node prints: `.aide/intent.aide` for the root, else the folder. */
	path: string;
	/** The indent step, `d<n>`; capped at 4. */
	depth: 0 | 1 | 2 | 3 | 4;
	description: string | null;
	alignment: TreeAlignment | null;
	/** `proposed` or `unreadable` draws a badge; approved, absent or null draws nothing. */
	approval?: "proposed" | "unreadable" | null;
	chips: FileChipModel[];
	/** `Working now · Build`, `Waiting on you` or `Last worked on` on the current module, else null. */
	current: string | null;
	misaligned: boolean;
	hasChildren: boolean;
	collapsed: boolean;
	/** How many modules a collapsed node hides below it; 0 when it is open or a leaf. */
	hiddenCount: number;
};

/** A tree node before any collapse or filter: where it sits and what it holds. */
export type TreeEntry = Omit<TreeNodeModel, "collapsed" | "hiddenCount"> & {
	/** Every folder above it in the tree, nearest last; a collapsed one hides it. */
	ancestors: string[];
	/** How many modules sit below it, at any depth. */
	descendants: number;
	/** An open todo, or a plan proposed or approved. */
	openWork: boolean;
};

/** The intent tree's data: every node in tree order, the totals the count line states, and the folders that start collapsed. */
export type TreeData = {
	kind: "tree";
	entries: TreeEntry[];
	counts: { modules: number; misaligned: number; openWork: number };
	initialCollapsed: string[];
};

/** One module in tree order with where it sits: the folders above it and how many modules are below it. */
export type FlatModule = { module: ModuleRow; ancestors: string[]; descendants: number; hasChildren: boolean };

/** What the tree tab draws: the tree, or the calm notice for a project that never reported its folder. */
export type TreePanelModel = TreeData | { kind: "unavailable" };

/** What the user has done to the tree tab: the path filter, the two toggles and the folded folders. It lives above the tab panel so it survives a tab switch. */
export type TreeView = {
	query: string;
	onlyOpen: boolean;
	onlyMisaligned: boolean;
	onlyPlans: boolean;
	onlyTodos: boolean;
	collapsed: ReadonlySet<string>;
};

/** What the archived list's permanent-delete flow is doing: the one row asking for confirmation (null when none is) and the reason its last delete failed. */
export type DeleteConfirm = { sessionId: string | null; error: string | null };

/** One row of the plans and todos table; `tone` and `icon` paint its status badge and `percent` its bar. */
export type PlanRowModel = {
	module: string;
	kind: "plan" | "todo";
	status: string;
	tone: "warn" | "run" | "done" | "outline" | "danger";
	icon: IconName;
	progress: string;
	percent: number;
	/** The current module's rows are highlighted. */
	highlighted: boolean;
	item: DrawerItem;
};

/** One task card on the board: its title and slug, the priority and type worded, whether this session picked it, and why the note was unreadable (null when it was read). */
export type TaskCardModel = {
	slug: string;
	title: string;
	priority: "p0" | "p1" | "p2" | "p3" | null;
	type: string | null;
	linked: boolean;
	unreadable: string | null;
	/** The reader's marks as words (`Not in this sprint`, `Unranked`, ...); empty when the task has none. */
	chips: string[];
};

/** One board column: every task in display order, how many the column holds, and how many show before `Show all`. */
export type BoardColumnModel = { id: BoardColumnId; name: string; total: number; tasks: TaskCardModel[]; cap: number };

/**
 * The line over the board's columns, already worded: the active sprint with its dates and goal, no
 * active sprint (with the next planned sprint as a control, or none), several sprints marked active,
 * or the old layout's migrate hint.
 */
export type BoardToolbarModel =
	| { kind: "sprint"; name: string; dates: string | null; goal: string | null }
	| { kind: "none"; next: { name: string; label: string } | null }
	| { kind: "conflict"; text: string }
	| { kind: "legacy"; hint: string };

/** The board as the Board tab draws it: its toolbar, its columns (four, or five in the old layout) with their count line, or the notice that says why there is none. */
export type BoardModel =
	| { kind: "board"; toolbar: BoardToolbarModel; columns: BoardColumnModel[]; countLine: string }
	| { kind: "unavailable"; tone: "calm" | "err"; heading: string; text: string; meta: string | null };

/** A notice for one planning view, already worded: the `Notice` box's tone, icon, heading, text and optional meta line. */
export type NoticeModel = { tone: "calm" | "err"; icon: IconName; heading: string; text: string; meta: string | null };

/**
 * One task as a planning list shows it: its title and slug, priority, the epic it names, the
 * reader's marks as words, and why the note was unreadable (null when it was read).
 */
export type PlanningTaskRow = {
	slug: string;
	title: string;
	priority: "p0" | "p1" | "p2" | "p3" | null;
	epic: string | null;
	chips: string[];
	unreadable: string | null;
};

/**
 * One group of the backlog: a planned or active sprint (`sprint` names it, `badge` says which), or
 * the unknown-sprint and unassigned groups (`sprint` and `badge` null). Dates and goal are already worded.
 */
export type BacklogGroupModel = {
	sprint: string | null;
	heading: string;
	badge: "Active" | "Planned" | null;
	dates: string | null;
	goal: string | null;
	countLine: string;
	rows: PlanningTaskRow[];
};

/** The Backlog view: its groups in display order, then one muted line per sprint note that could not be read. */
export type BacklogModel = { groups: BacklogGroupModel[]; unreadable: string[] };

/** One epic of the Epics view: a readable note with its status, target and progress worded, or an unreadable one with its reason. */
export type EpicRowModel =
	| { kind: "epic"; slug: string; title: string; goal: string | null; status: "Open" | "Done" | "Unknown status"; target: string | null; progress: string }
	| { kind: "unreadable"; slug: string; reason: string };

/** The Epics view: one row per epic, then the tasks naming an epic that has no readable note (empty when none). */
export type EpicsModel = { rows: EpicRowModel[]; unknownEpic: PlanningTaskRow[] };

/** One relation line of a roadmap entry: its label and the task slugs it names. */
export type RoadmapRelationModel = { label: "Blocked by" | "Blocks" | "Related"; slugs: string[] };

/** One line of a roadmap list: a task with its rank, state label, target and relations, or a link that names no task. */
export type RoadmapEntryModel =
	| { kind: "task"; rank: number; task: PlanningTaskRow; state: string; target: string | null; relations: RoadmapRelationModel[] }
	| { kind: "missing"; rank: number; slug: string; text: string };

/** One block of the Roadmap view: an epic's heading, progress and target, its ranked entries, and its tasks the roadmap does not list. */
export type RoadmapSectionModel = {
	slug: string;
	heading: string;
	progress: string | null;
	target: string | null;
	badge: "Not ranked" | null;
	entries: RoadmapEntryModel[];
	unranked: PlanningTaskRow[];
};

/** The Roadmap view: one block per epic section, then the Unplanned list and its unranked rows. */
export type RoadmapModel = { sections: RoadmapSectionModel[]; unplanned: RoadmapEntryModel[]; unrankedUnplanned: PlanningTaskRow[] };

/** Where a rail cell stands; `todo` is a phase no event has reported (the handoff's dashed cell). */
export type RailCellState = "todo" | "run" | "wait" | "done" | "fail";

/**
 * One of the rail's nine cells, every field already worded; `loop` is the `round <r>` badge on a running Fix, else null.
 * `skipped` is present only when the stage was skipped; the cell keeps the `todo` look and its meta reads `Skipped · <reason>`.
 */
export type RailCell = { name: string; state: RailCellState; meta: string; loop: string | null; skipped?: true };

/** One side lane (Structure, Align, Refactor, Cleanup), worded the same way. */
export type LaneCell = {
	name: "Structure" | "Align" | "Refactor" | "Cleanup";
	state: "todo" | "run" | "done" | "fail";
	meta: string;
	/** Present only when the lane's stage was skipped; the lane keeps the `todo` look and its meta reads `Skipped · <reason>`. */
	skipped?: true;
};

/**
 * The phase rail as the page draws it: nine cells, four lanes and the module they describe (null when no
 * event names one), named by its pipeline (null for a session that reported none). `outside` is the
 * rail's own "working outside the pipeline" report; `hidden` is set when status holds no rail for the
 * session (an ended session has none, brief #86) and nothing is drawn.
 */
export type RailView = { phases: RailCell[]; lanes: LaneCell[]; module: string | null; pipeline: string | null; outside: boolean; hidden: boolean };

/** What a cell says about itself before it is given its name. */
export type RailCellDescription = Omit<RailCell, "name">;

/** The nine cells of the rail, in order: the phases that run on the main line plus Plan approval and Done, which no phase names. */
export type RailSlot = "spec" | "research" | "synthesize" | "plan" | "approval" | "build" | "qa" | "fix" | "done";

/** What every cell is read from: the rail's stages, the events of the rail's pipeline and the clock. */
export type RailContext = {
	stages: RailPhase[];
	/** The module the pipeline's newest module-naming event reports, project-relative (`.` for the root); null when none names one. */
	module: string | null;
	sessionId: string;
	projectRoot: string;
	status: Status | null;
	/** Every held event whose `pipeline` is the rail's, oldest first; for a rail with no pipeline, the rail session's events that name none. */
	pipelineEvents: ObserverEvent[];
	now: Date;
};

/** One labelled value on the now card's line (`agent aide-qa`); `mono` is for paths, slugs and agent names. */
export type NowCardPart = { label: string; value: string; mono: boolean };

/** The build step bar and the step it stands on: `total` segments, `done` finished, `running` under way, `text` the plan's own words for it (null until loaded). */
export type NowCardSteps = { total: number; done: number; running: number; head: string; text: string | null };

/** The now card in one of its five states, every field already worded; the component only lays it out. */
export type NowCardModel = {
	kind: "run" | "wait" | "fix" | "idle" | "empty";
	state: string;
	icon: IconName;
	title: string;
	titleMono: string | null;
	sub: string | null;
	parts: NowCardPart[];
	time: string | null;
	timeLabel: string | null;
	steps: NowCardSteps | null;
	hint: string | null;
	/** The pipeline the card's session works in, printed before the title (`<pipeline> · Build`); null or absent when its rail names none or the card has no rail. */
	pipeline?: string | null;
};

/** The tone of a badge in the page's own words: the handoff's `av-badge` modifiers. */
export type BadgeTone = PlanRowModel["tone"];

/** One section of the drawer: its heading with icon and optional badge, then one body type. */
export type DrawerBlockModel = {
	heading: string;
	icon: IconName;
	badge: { text: string; tone: BadgeTone } | null;
} & (
	| { type: "fm"; rows: { key: string; value: string; list: string[] | null }[] }
	| { type: "text"; paras: string[] }
	| { type: "list"; items: string[] }
	| { type: "pre"; text: string }
	| { type: "kv"; rows: { key: string; value: string; mono: boolean }[] }
	| { type: "check"; items: { no: string; text: string; done: boolean; sub: boolean; current: boolean }[] }
	| { type: "issues"; items: { loc: string; text: string; done: boolean }[] }
	| { type: "md"; markdown: string }
);

/** The drawer as drawn: its kind word, title (mono for a path, slug or version), meta line and blocks. */
export type DrawerModel = {
	kind: string;
	title: string;
	titleMono: boolean;
	meta: string | null;
	blocks: DrawerBlockModel[];
	/** A task's column, priority and type, drawn as chips under its title (the same chips Home uses); absent for every other item. */
	taskChips?: { column: string; priority: string | null; type: string | null };
	/** A module's alignment, drawn as a status icon in the compact header; absent for every other item. */
	alignment?: TreeAlignment | null;
	/** A module's files, one accordion row each, and the one open first; absent for every other item. */
	sections?: { open: ModuleFileKind; list: DrawerSection[] };
};

/** One file of a module's drawer: its kind, its file name as the row label, its status line and its blocks. */
export type DrawerSection = { kind: ModuleFileKind; label: string; path: string; status: string | null; blocks: DrawerBlockModel[] };

/** What the drawer reads besides its item: how to reach the observer, the project's status and held events, and the session the view follows. */
export type DrawerContext = {
	token: string;
	projectKey: string;
	status: Status | null;
	events: ObserverEvent[];
	sessions: SessionRowModel[];
	focus: string;
	now: Date;
};

/** The AIDE files of one module that the module drawer reads; null where the module lists none. `brief` is read only when a brief was opened. */
export type ModuleFiles = { spec: string | null; plan: string | null; todo: string | null; brief: string | null; research: string | null; session: string | null };

/** The file a drawer block is built from; `file` is any file the module drawer does not draw. */
export type DrawerFileRole = keyof ModuleFiles | "file";

/** What an item needs fetched before its drawer can be built. */
export type DrawerFetchPlan =
	| { type: "none" }
	| { type: "files"; files: { role: DrawerFileRole; path: string }[] }
	| { type: "task"; slug: string };

/** One kanban task as the observer serves it. */
export type TaskNote = { slug: string; column: TaskFolderId; markdown: string; task: BoardTask };

/** What a `DrawerFetchPlan` fetched: the texts by role, or the task. */
export type DrawerSource =
	| { type: "none" }
	| { type: "files"; texts: Partial<Record<DrawerFileRole, string>> }
	| { type: "task"; note: TaskNote };

/** Which of a module's files an opened file stands for; it decides which block leads the module drawer. */
export type ModuleFileKind = "spec" | "plan" | "todo" | "brief" | "research" | "session";

/** One session as the sessions list draws it. */
export type SessionRowModel = {
	sessionId: string;
	startedAt: string;
	lastEventAt: string | null;
	eventCount: number;
	/** The session's liveness exactly as the observer judged it; the page only counts the quiet minutes forward (`describeLiveness`). */
	liveness: SessionLiveness;
	task: string | null;
	/** The slug of the session's newest task, for linking to the task note; null with none. */
	taskSlug?: string | null;
	label: string | null;
};

/** One checklist line of a plan or todo file. */
export type ChecklistItem = {
	number: string | null;
	text: string;
	loc: string | null;
	done: boolean;
	sub: boolean;
};

/** A spec file read for the drawer, or the error that stopped the read. */
export type SpecView =
	| {
			scope: string;
			intent: string;
			desired: string[];
			undesired: string[];
			sections: { heading: string; markdown: string }[];
	  }
	| { error: string };

/** A session record that was read: the only state the outline and the sections are built from. */
export type PresentSessionRecord = Extract<SessionRecord, { state: "present" }>;

/** One `##` section of the session record as the Record tab draws it. `empty` is the calm text to show when the section holds nothing, else null. */
export type RecordSection = {
	id: string;
	heading: string;
	markdown: string;
	subsections: { heading: string; markdown: string }[];
	empty: string | null;
};

/** One jump link of the record outline; `count` is the list-item count as text, blank when there is none (or for the pinned section). */
export type RecordOutlineEntry = { id: string; label: string; pinned: boolean; count: string };

/** The Record tab: why there is no record, or the outline, the pinned "Where this cycle stopped" section and the others. */
export type RecordModel =
	| { kind: "missing" | "unreadable"; message: string }
	| { kind: "present"; outline: RecordOutlineEntry[]; pinned: RecordSection | null; sections: RecordSection[] };

/** One open waiting file on Home's amber card: who waits, on what, for how long, and the link that opens that file's session. */
export type WaitCardModel = {
	key: string;
	project: string;
	file: string;
	module: string;
	since: string;
	at: string;
	href: string;
};

/** One live or idle session on Home: its project, start, what it is doing now (the badge), and the link to its view. */
export type LiveRowModel = {
	key: string;
	project: string;
	start: string;
	badge: { word: string; className: "run" | "wait" | "neutral"; icon: IconName };
	/** What it is doing now: the running phase (with the Build step), `Working outside the pipeline` or `No phase running`; null while a gate is open, where the module and elapsed say it. */
	phase: string | null;
	/** The pipeline of the session's rail; null when its rail names none or it has no rail. */
	pipeline: string | null;
	/** Whether the session's rail says it works outside the pipeline. */
	outside: boolean;
	module: string | null;
	agent: string | null;
	elapsed: string | null;
	href: string;
};

/** One project on Home: its header facts, its sessions, and the link to its newest session (null with none). */
export type ProjectRowModel = {
	projectKey: string;
	name: string;
	root: string | null;
	kanbanTag: string | null;
	liveCount: number;
	waiting: boolean;
	/** The time of the project's newest event, what Home sorts projects by. */
	lastEventAt: string | null;
	/** `lastEventAt` as the row prints it (`3h ago`). */
	lastActivity: string | null;
	rows: SessionRowModel[];
	openHref: string | null;
	/** What the project's live session is doing now (waiting first, else the newest live or idle one); null when none is running. */
	status?: LiveRowModel | null;
	/** The task the status session is working on (its title), from its `task` events; null when none was reported. */
	task?: string | null;
	/** That task's slug and the link that opens it in the project page's Details; null with no task. */
	taskSlug?: string | null;
	taskHref?: string | null;
	/** The status session's phase rail cells, for the expanded row; null with no running session. */
	rail?: RailCell[] | null;
};

/** What Home shows: the header line and pill, the waiting cards, the live sessions, and every project. */
export type HomeModel = {
	subtitle: string;
	conn: ConnState;
	empty: boolean;
	filterable: boolean;
	waits: WaitCardModel[];
	live: LiveRowModel[];
	projects: ProjectRowModel[];
};



/** The kind of a history row; it picks the glyph, the screen-reader word and the colour (`k-<kind>`). `files` is a group of file writes, `sub` one path inside it. */
export type HistoryKind =
	| "start"
	| "prompt"
	| "task"
	| "phase"
	| "pipeline"
	| "skip"
	| "done"
	| "wait"
	| "approve"
	| "step"
	| "issues"
	| "pass"
	| "commit"
	| "release"
	| "move"
	| "error"
	| "files"
	| "sub";

/** The groups the history's type filters count and keep; `sessions` and `moves` are counted but have no filter. */
export type HistoryCategory = "phases" | "gates" | "qa" | "tasks" | "files" | "commits" | "prompts" | "errors" | "sessions" | "moves";

/** One history row as drawn, every field already worded; `files` holds the group of file writes folded under it (a `files` row holds its `sub` rows). */
export type HistoryRowModel = {
	id: string;
	sessionId: string;
	/** `HH:MM`; empty on the rows of a file group, which carry no time of their own. */
	time: string;
	day: string;
	kind: HistoryKind;
	category: HistoryCategory;
	icon: IconName;
	/** The screen-reader word for the glyph, with its colon (`phase started: `). */
	kindWord: string;
	label: string;
	mono: string | null;
	meta: string | null;
	/** The row's session start (`HH:MM`) while two sessions share the history, else null. */
	sessionTag: string | null;
	/** What a click opens in the drawer; null when the row has nothing to open. */
	item: DrawerItem | null;
	files: HistoryRowModel[];
};

/** What the history panel draws: every row oldest first, the event total, the sessions to filter by (two or more only) and the rows per category. */
export type HistoryModel = {
	rows: HistoryRowModel[];
	total: number;
	sessions: { id: string; label: string }[];
	counts: Partial<Record<HistoryCategory, number>>;
};

/** One line of the history list as drawn: a day header, or a row. */
export type HistoryListItem = { kind: "day"; key: string; text: string } | { kind: "row"; row: HistoryRowModel };

/** The history panel's type filter: every row, or one category. */
export type HistoryTypeFilter = "all" | Exclude<HistoryCategory, "sessions" | "moves">;

/** One live session in the header switcher: its start, what it is doing now, and whether the view follows it. */
export type SwitcherOption = { id: string; start: string; now: string; pressed: boolean };

/** The session header's words: the way home, the project, the session's start, the root and kanban tag where known, and the switcher (empty unless two sessions are live or idle). */
export type SessionHeaderModel = {
	homeHref: string;
	project: string;
	/** `HH:MM`; null when the stream holds no start for the session. */
	sessionStart: string | null;
	rootPath: string | null;
	kanbanTag: string | null;
	switcher: SwitcherOption[];
};

/** The amber banner's words: the file and module that wait, for how long, and the waiting file's path the banner's button opens. */
export type WaitBannerModel = { file: string; module: string; since: string; path: string };

/** One tab of the session view; `count` is the figure after its label (null for none), `tone` paints it, `phoneOnly` hides the tab on desktop. */
export type TabModel = {
	id: SessionTab;
	label: string;
	icon: IconName;
	count: string | null;
	tone: "default" | "danger";
	phoneOnly: boolean;
};

/** The plan file and step the running Build has reached, whose words the now card shows. */
export type StepSource = { file: string; step: number };

/** Everything the session view draws, derived from the stream state; `focus` is the session the card, rail and history follow. */
export type SessionModel = {
	status: Status | null;
	events: ObserverEvent[];
	sessions: SessionRowModel[];
	focus: string;
	header: SessionHeaderModel;
	/** Null when the stream holds no recording of the session (nothing is live). */
	conn: ConnState | null;
	notFound: boolean;
	reconnecting: boolean;
	/** `HH:MM:SS` of the newest held event, for the reconnecting banner; null with none. */
	lastUpdate: string | null;
	waiting: WaitBannerModel | null;
	/** The file the page opens as if clicked, when it changes (`status.surfaced`). */
	surfaced: WaitingFile | null;
	/** Set when the view is ready and its tree holds no AIDE file at all: the folder the session reported. */
	notInstalled: { projectRoot: string } | null;
	card: NowCardModel;
	phases: RailCell[];
	lanes: LaneCell[];
	/** What the rail says about itself beyond its cells: its pipeline, whether the session works outside it, whether nothing is drawn. */
	rail: Pick<RailView, "pipeline" | "outside" | "hidden">;
	tree: TreePanelModel;
	/** Null for a project that never reported its folder. */
	plans: PlanRowModel[] | null;
	board: BoardModel;
	record: RecordModel;
	history: HistoryModel;
	tabs: TabModel[];
	title: string;
};
