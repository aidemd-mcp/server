import type { BrainSectionContractEntry, BrainSectionField, BrainSectionMarker } from "@/service/brainContract/index.js";
import type brainContract from "@/service/brainContract/index.js";

import type { AlignmentValue, WorkStatus, SpecApproval } from "@/util/governedValue/types/index.js";
import type { HookEventName } from "@/service/observer/event/types/index.js";

export type { BrainSectionContractEntry, BrainSectionField, BrainSectionMarker } from "@/service/brainContract/index.js";
export type { GovernedKind, GovernedField, AlignmentValue, WorkStatus, ApprovalValue, SpecApproval } from "@/util/governedValue/types/index.js";
export type { ObserverEventInput, ObserverEvent, SessionStartedEvent } from "@/service/observer/event/shared/schema/index.js";
export type { ObserverRecord } from "@/service/observer/event/shared/observerRecord/index.js";
export type { EndedMark } from "@/service/observer/event/shared/endedMark/index.js";
export type { Presence } from "@/service/observer/event/shared/presenceRecord/index.js";
export type { RecordOutcome, SessionLog, DeleteOutcome, ProjectLog, SessionLiveness, UnlinkedPresence, LivenessReport, RawSessionLog, HookEventName, TouchPresenceInput, TouchOutcome, EndSessionOutcome, ConversationRef, CallerConversation, MarkClosedOutcome, ReopenOutcome } from "@/service/observer/event/types/index.js";
export type { BoardColumnId, ReportedLocation, BoardUnavailable, BoardTask, BoardColumn, Board, BoardResult, TaskReadResult, SprintColumnId, TaskFolderId, TaskMark, SprintStatus, SprintNote, SprintSummary, BoardSprint, EpicStatus, EpicNote, EpicEntry, BacklogGroup, AvailableBacklog, BacklogResult, AvailableEpics, EpicsResult, AvailableRoadmap, RoadmapResult, ReadableTask, Span, DerivedEpicStatus, EpicWithTasks, RoadmapSprint, RoadmapRow, RoadmapAxisSprint, SprintBlocker, SprintTask, SprintGroup, SprintDetail, AvailableSprint, SprintResult, EpicOption, BacklogOtherSprint } from "@/service/observer/kanban/types/index.js";
export type { Phase, StatusInput, FileProgress, TreeFileEntry, TreeFileKind, ModuleNode, WorkFileEntry, SessionRecord, SessionSummary, RunningWork, WaitingFile, RailPhaseState, RailPhase, PipelineRail, HistoryRow, StatusPart, StatusProblem, Status } from "@/service/observer/status/types/index.js";

/** The four .aide spec types: intent, research, plan, todo. */
export type AideFileType = "intent" | "research" | "todo" | "plan";

/** Parsed YAML frontmatter from an .aide file. */
export interface AideFrontmatter {
	/** Module scope label (e.g. ".", "cli", "tools/discover"). */
	scope?: string;
	/** One-line purpose statement. Makes ancestor chains in aide_discover self-contained. */
	description?: string;
	/** Human-readable intent statement for this module. */
	intent?: string;
	/** Desired and undesired outcome lists. */
	outcomes?: {
		desired: string[];
		undesired: string[];
	};
}

/** A parsed body section split on `##` headings. */
export interface BodySection {
	/** The heading text without the `## ` prefix. */
	heading: string;
	/** Full section content (everything between this heading and the next). */
	content: string;
	/** First sentence or paragraph-count summary. */
	summary: string;
}

/** A discovered .aide file with metadata. */
export interface AideFile {
	/** Absolute path to the file. */
	path: string;
	/** Path relative to the project root, POSIX-normalized. */
	relativePath: string;
	/** Classified type based on filename. */
	type: AideFileType;
	/** First ~80 chars of the first paragraph, for tree summaries. */
	summary: string;
	/** Frontmatter description field — one-line human-readable summary. Empty string when absent. */
	description?: string;
	/** Alignment from frontmatter — set only for intent specs, read under either the `alignment` key or the older `status` name. */
	alignment?: AlignmentValue;
	/** Work status from frontmatter — set only for plan.aide and todo.aide. */
	workStatus?: WorkStatus;
	/** Approval from frontmatter — set only for intent specs; a spec recording none is approved, an invalid or unreadable one is neither; absent when a shallow scan's head does not show it. */
	approval?: SpecApproval;
	/** YAML parse error message — present only when frontmatter failed to parse. */
	parseError?: string;
}

/** Result of scanning a directory tree for .aide files. */
export interface ScanResult {
	/** Project root that was scanned. */
	root: string;
	/** All discovered .aide files. */
	files: AideFile[];
}

/** A validation warning found by aide_validate. */
export interface ValidationWarning {
	/** Category of the warning. */
	kind:
		| "orphaned-spec"
		| "missing-spec"
		| "naming-conflict"
		| "broken-link"
		| "orphaned-research"
		| "missing-description"
		| "parse-error"
		| "missing-alignment"
		| "invalid-alignment"
		| "plan-without-spec"
		| "approved-without-code"
		| "missing-approval"
		| "invalid-approval";
	/** Path relative to project root where the issue was found. */
	path: string;
	/** Human-readable description of the issue. */
	message: string;
}

/** Result of validating a project's .aide files. */
export interface ValidationResult {
	/** Project root that was validated. */
	root: string;
	/** All warnings found. */
	warnings: ValidationWarning[];
}

/** What aide_scaffold returns: the message text, and whether it is a refusal. */
export type ScaffoldResult = {
	text: string;
	/** True only for a refusal. */
	isError: boolean;
};

/** Context returned alongside a read .aide file. */
export interface ReadResult {
	/** Full file content. */
	content: string;
	/** Classified type. */
	type: AideFileType;
	/** Related specs in the same directory. */
	siblings: AideFile[];
	/** Links found in the content (relative paths, wikilinks, URLs). */
	links: string[];
}

/** Supported agent frameworks for aide_init. */
export type FrameworkType = "claude" | "cursor" | "windsurf" | "copilot";

/** How an MCP server entry launches. Global runs the installed command; local runs it through npx. */
export type LaunchMode = "global" | "local";

/** Whether a package is installed globally, and the command that would install it. */
export type GlobalPackageStatus = {
	name: string;
	installed: boolean;
	installCommand: string;
};

/**
 * An npx-launched aide entry's switch to the global `aidemd-mcp` command, reported
 * by aide_upgrade's mcp step. `key` is the MCP key that holds the entry (never
 * renamed), `installed` whether `@aidemd-mcp/aidemd-mcp` is installed globally, and
 * `installCommand` what installs it. The tool writes the switch only once the
 * package is installed.
 */
export type McpGlobalSwitch = GlobalPackageStatus & { key: "aide" | "aidemd-mcp" };

/**
 * The running aide server is behind the latest published version. `installed`
 * is the version actually running (a pin edited but not yet restarted still
 * reports the old running version, which is accurate). `launch` names how the
 * project's aide entry launches it, so the caller offers the matching remedy
 * (`"global"`: update the global install; `"local"`: an npx launch, pinned or
 * unpinned, whose pin moves to `latest`). `versionsBehind` and `highlights`
 * come from the published release history, which the running server has never
 * seen.
 */
export type BehindNotice = {
	/** The running server's own version, for every launch kind. */
	installed: string;
	/** The latest published version (the registry's `latest` dist-tag). */
	latest: string;
	/** How the project's aide entry launches the server. */
	launch: LaunchMode;
	/** Published `x.y.z` releases after `installed` up to and including `latest`; always 1 or more. */
	versionsBehind: number;
	/** 0 to 3 one-line highlights of what those releases added, fixed or changed; empty when the notes could not be fetched or held nothing to pick. */
	highlights: string[];
};

/** The registry's latest dist-tag and every published version string, read in one request by aide_info; `latest` is always one of `versions`. */
export type PublishedVersions = { latest: string; versions: string[] };

/** The Keep a Changelog subsections a version notice may draw highlights from, in no particular order (the rank lives with the picker). */
export type ReleaseNoteHeading = "Added" | "Fixed" | "Changed";

/** One top-level changelog bullet under a versioned release heading and one of the highlight subsections, `[migration]` bullets excluded; `text` is the bullet without its leading `- `. */
export type ReleaseNoteBullet = {
	version: string;
	heading: ReleaseNoteHeading;
	text: string;
};

/** Resolved paths for a detected agent framework. */
export interface FrameworkConfig {
	/** Which framework was detected (or overridden). */
	framework: FrameworkType;
	/** Path to the agent config file relative to project root (e.g., "CLAUDE.md"). */
	configPath: string;
	/** Directory for slash command files relative to project root. */
	commandDir: string;
	/** Path to MCP config file relative to project root. */
	mcpConfigPath: string;
	/**
	 * Directory for the host-side AIDE methodology doc directory, relative to
	 * the project root. The sibling helpers `writeMethodology` and
	 * `installMethodologyDocs` both derive the host-side doc directory location
	 * from this single field — the stub names the path, the installer writes into
	 * it, and any disagreement between the two sides would send agents to an
	 * empty directory. Editing this value is the one-place change for the
	 * host-side doc directory location across the init subtree.
	 */
	docHubDir: string;
	/** Directory for agent files relative to project root. */
	agentDir: string;
	/** Directory for skill files relative to project root. */
	skillDir: string;
}

/**
 * A single MCP server prescription returned by init and upgrade.
 * Represents the key name and server entry the MCP config needs.
 * The calling agent reads the existing config, merges this entry, and writes.
 */
export interface McpPrescription {
	/** The mcpServers key name (e.g. "aide", "brain"). */
	key: string;
	/**
	 * The server entry to merge into mcpServers. `args` is `(string | null)[]` — null
	 * entries at any index are the explicit unwired-slot signal forwarded verbatim from
	 * brain.aide via parseBrainAide + interpolateArgs. Sync refuses to write a null-bearing
	 * entry; the null must be filled by the user before sync runs.
	 */
	entry: { command: string; args: (string | null)[] };
}

/**
 * The aide entry's npx version pin moving to a version the caller named. `from`
 * is the version in the entry's package spec today, or null when the spec
 * carries none (`@aidemd-mcp/aidemd-mcp` bare); it may be a non-exact tag or range
 * such as `latest`. `to` is the exact `x.y.z` the caller named. Reported by
 * aide_upgrade's mcp step; it never carries MCP config text.
 */
export type McpPinMove = { from: string | null; to: string };

/**
 * One matcher group of a Claude Code `hooks.<event>` array. `timeout` is in
 * seconds. Produced by install's `mergeLocal/aideHookEntries`; consumed by
 * `mergeLocal` and `stripProject` when they read and write hook entries.
 */
export type HookMatcherGroup = {
	matcher?: string;
	hooks: { type: "command"; command: string; timeout?: number }[];
};

/**
 * The three files the hooks category may touch: `.claude/settings.local.json`
 * (`local`), `.claude/settings.json` (`project`) and `.gitignore` (`gitignore`).
 * Consumed by `HooksFilePlan` and `HooksCategoryPlan`.
 */
export type HooksSettingsFile = "local" | "project" | "gitignore";

/**
 * The plan for one file of the hooks category. `filePath` is absolute. `content`
 * is present only on `create` and `update` and is the whole new file. `tracked`
 * is present only on the `local` entry: whether git tracks that file. Produced by
 * install's `planHooks`; consumed by `installHooks` and `checkHooksConfig`.
 */
export type HooksFilePlan = {
	file: HooksSettingsFile;
	filePath: string;
	change: "create" | "update" | "none";
	content?: string;
	tracked?: boolean;
};

/**
 * The hooks category's plan, discriminated on `state`. `no-global-install`:
 * the package is not installed globally, `filePath` is the local settings file
 * and nothing was read. `malformed`: every malformed settings file, local first,
 * and nothing is planned. `planned`: the local file always, then the project
 * file, then `.gitignore`, the last two only when they change. Produced by
 * install's `shared/planHooks`, the one planner for install (`installHooks`),
 * upgrade (`checkHooksConfig`) and, through upgrade, `aide_info`.
 */
export type HooksCategoryPlan =
	| { state: "no-global-install"; filePath: string; globalPackage: GlobalPackageStatus }
	| { state: "malformed"; files: { file: Exclude<HooksSettingsFile, "gitignore">; filePath: string; reason: string }[] }
	| { state: "planned"; files: HooksFilePlan[] };

/**
 * The local settings file's merge plan, discriminated on `state`. `merged` is
 * the whole new file text; the events of `outdated` are those with no current
 * AIDE hook. Produced by install's `mergeLocal`; consumed by `planHooks`.
 */
export type LocalHooksPlan =
	| { state: "absent"; merged: string }
	| { state: "complete" }
	| { state: "outdated"; events: HookEventName[]; merged: string }
	| { state: "malformed"; reason: string };

/**
 * The shared settings file's strip plan, discriminated on `state`. `events` is
 * `string[]`, not `HookEventName[]`, because AIDE hooks are found and stripped
 * under any `hooks` key the user's file holds; `stripped` is the whole new file
 * text. Produced by install's `stripProject`; consumed by `planHooks`.
 */
export type ProjectHooksPlan =
	| { state: "absent" }
	| { state: "clean" }
	| { state: "holds"; events: string[]; stripped: string }
	| { state: "malformed"; reason: string };

/**
 * Whether git tracks one path. Produced by `ignoreLocal/inspectGit`, which
 * returns `null` (not this type) outside a work tree; consumed by `ignoreLocal`
 * inside `planHooks`.
 */
export type GitPathStatus = { tracked: boolean };

/**
 * The `.gitignore` plan for the local settings file. `edit` is null when the
 * project's root `.gitignore` already covers that file; `content` is the whole
 * new `.gitignore`. Produced by `ignoreLocal`; consumed by `planHooks`.
 */
export type LocalIgnorePlan = {
	tracked: boolean;
	edit: { change: Exclude<HooksFilePlan["change"], "none">; content: string } | null;
};

/**
 * A settings file parsed for the hooks planner. `hooks` is `{}` when the key is
 * absent; `reason` is the message the malformed states carry. Produced by
 * `planHooks/shared/parseSettings`; consumed by `mergeLocal` and `stripProject`.
 */
export type ParsedHooksSettings =
	| { ok: true; settings: Record<string, unknown>; hooks: Record<string, unknown> }
	| { ok: false; reason: string };

/**
 * What `aide init` still owes the user for the hooks category. `files` are the
 * malformed files' paths as `src/cli/init` prints them. Produced by `src/cli/init`
 * from the hooks init steps; consumed by its deferred-categories message.
 */
export type HooksFollowUp =
	| { kind: "merge" }
	| { kind: "malformed"; files: string[] }
	| { kind: "global-install"; installCommand: GlobalPackageStatus["installCommand"] };

/**
 * The category of a single init step. The calling agent uses this
 * discriminant to walk through categories with the user. `hooks` writes AIDE's
 * own Claude Code hook entries to `.claude/settings.local.json`, removes AIDE's
 * entries from the shared `.claude/settings.json`, and adds
 * `.claude/settings.local.json` to `.gitignore` when git does not ignore it.
 * `reference` installs the tool and hook reference pages under
 * `.aide/reference/`, a category of its own, apart from the methodology docs.
 */
export type InitCategory =
	| "framework"
	| "methodology"
	| "reference"
	| "agents"
	| "skills"
	| "mcp"
	| "brain"
	| "ide"
	| "readme"
	| "hooks";

/**
 * Status of a single init step.
 *
 * Planning outcomes (returned by the dry-run phase before any writes):
 * - `"would-create"` — target path does not exist; the tool will write it.
 * - `"would-overwrite"` — target path exists but its bytes differ from
 *   canonical; the agent must prompt the user before the tool writes.
 * - `"would-skip"` — the tool deliberately declines to act (e.g. canonical
 *   read failed, VS Code CLI absent, Zed JSON parse failure). Not the same
 *   as a file that is already at canonical bytes.
 * - `"exists"` — target path exists and its bytes match canonical (or the
 *   step is already satisfied). Nothing to do.
 *
 * Execution outcomes (returned by applySteps after writes):
 * - `"created"` — the tool wrote a `would-create` step to disk.
 * - `"overwritten"` — the tool wrote a `would-overwrite` step to disk after
 *   the agent obtained user approval for the category.
 */
export type InitStepStatus =
	| "would-create"
	| "would-skip"
	| "would-overwrite"
	| "exists"
	| "created"
	| "overwritten";

/**
 * A single step in the init plan returned by aide_init.
 * For `would-create` steps, `content` carries the bytes to write (for file steps)
 * or `prescription` carries the MCP entry (for MCP steps).
 */
export interface InitStep {
	/** Human-readable name for this step. */
	name: string;
	/** Planning status — what the agent should do with this step. */
	status: InitStepStatus;
	/** Category for grouping during agent-user conversation. */
	category: InitCategory;
	/** Absolute target path on disk where this step writes. */
	filePath: string;
	/**
	 * File content to write — present for `would-create` AND `would-overwrite`
	 * file steps; absent for `would-skip` and `exists` steps. Planning helpers
	 * must carry the canonical bytes for overwrites too so that `applySteps`
	 * can write them when the agent proceeds after user approval.
	 */
	content?: string;
	/** MCP prescription — present for `would-create` MCP steps, absent for `exists`. */
	prescription?: McpPrescription;
	/** True when the MCP config file exists but cannot be parsed as JSON. */
	configMalformed?: boolean;
	/**
	 * Present on every would-create aide MCP step (the entry is always the
	 * global command); never on `exists`. Also present on the hooks `would-skip`
	 * step when the package is not installed globally (`installed` false).
	 */
	globalPackage?: GlobalPackageStatus;
	/**
	 * CLI command the agent should execute for steps that require external
	 * tooling (e.g. `code --install-extension <vsixPath>` for VS Code), and for
	 * the session record step, where it tells the agent to call aide_scaffold
	 * with type "session".
	 * Present only on `would-create` steps (the IDE VS Code step and the
	 * session record step) that pass through applySteps without being written
	 * to disk.
	 * Also present on the would-create aide MCP step when `@aidemd-mcp/aidemd-mcp`
	 * is not installed globally: it tells the agent to run the install via Bash
	 * before merging the prescription, and not to merge if the install fails.
	 * Absent on that step when the package is installed.
	 * Also present on the hooks `would-skip` step when the package is not
	 * installed globally (install first, then apply the hooks category again),
	 * and on each hooks `would-skip` step for a malformed settings file (the stop
	 * naming the file and reason).
	 */
	instructions?: string;
	/**
	 * Content-free summary of the brain config. Present only on the brain config
	 * (brain.aide) step, on every status. Carries no section text, purposes,
	 * repair blocks or migration bodies.
	 */
	brainSummary?: BrainStepSummary;
}

/**
 * One contract section as the `InitStep.brainSummary` reports it. `seedPath` is
 * present only on seed entries. `templateBytes` is the UTF-8 byte length of the
 * latest bundled template's section (the bytes strictly between its markers).
 */
export type BrainStepSection = {
	marker: BrainSectionMarker;
	role: "live" | "seed";
	seedPath?: string;
	templateBytes: number;
};

/**
 * Content-free summary of the brain config carried on `InitStep.brainSummary`.
 * `sections` is the contract in order. `missingSections` and `staleSections`
 * name markers only. `legacyLauncher` lists the reasons the launcher is legacy,
 * or `null`. `templateIntegration` is whether the launcher is the bundled
 * template integration, or `null` when the file is absent or unparseable. A
 * would-create step, and an unparseable file, report empty arrays and `null`s.
 */
export type BrainStepSummary = {
	sections: BrainStepSection[];
	missingSections: BrainSectionMarker[];
	staleSections: BrainSectionMarker[];
	legacyLauncher: LegacyLauncherReason[] | null;
	templateIntegration: boolean | null;
};

/**
 * One absent brain config section plus the bytes and position needed to insert
 * it. `block` is the full marker-wrapped section, byte-identical to the latest
 * bundled template. `insertAfter` is the exact close-marker text the block goes
 * directly after, or `null` for the start of the body. Consumed by aide_upgrade's
 * brain insertion, not by the agent. Insertion semantics are defined in
 * provisionBrain brief commitment #6.
 */
export type BrainSectionRepair = BrainSectionContractEntry & {
	block: string;
	insertAfter: string | null;
};

/**
 * Why a brain launcher counts as legacy. `unpinned` and `unversioned` mean the
 * npx package spec carries no version; `older-pin` means it pins a version
 * older than this server; `missing-auto-confirm` means the npx args lack the
 * auto-confirm flag. `npx-launch` means the launcher runs the bundled brain
 * package through npx at all, which is legacy because the canonical brain
 * launcher is the global `mcpvault` command; it is always the first reason, and
 * the others describe the pin. Produced by provisionBrain's launcher check;
 * consumed by `BrainLauncherOffer`, `BrainMigrationNotice` and `UpgradeFileResult`.
 */
export type LegacyLauncherReason =
	| "npx-launch"
	| "unpinned"
	| "unversioned"
	| "older-pin"
	| "missing-auto-confirm";

/**
 * A proposed launcher rewrite for a legacy brain launcher. `before` is the
 * user's `mcpServerConfig` as parsed; `after` is the global replacement
 * (`mcpvault` with every arg after the npx package spec), the one form a legacy
 * launcher moves to. Produced by provisionBrain; consumed by aide_upgrade's brain
 * preview and apply via `BrainMigration`, no longer carried on `InitStep`.
 */
export type BrainLauncherOffer = {
	reasons: LegacyLauncherReason[];
	before: BrainAideMcpServerConfig;
	after: BrainAideMcpServerConfig;
};

/**
 * One stale brain config section plus its replacement. `before` and `after`
 * are the bytes strictly between that section's markers: `before` is the
 * user's, verbatim, and `after` is the latest bundled template's. Produced by
 * provisionBrain; consumed by aide_upgrade's brain preview and apply via
 * `BrainMigration`, no longer carried on `InitStep`.
 */
export type BrainStaleSectionOffer = BrainSectionContractEntry & {
	before: string;
	after: string;
};

/**
 * Everything aide_init offers to migrate in an existing brain config: stale
 * sections and a legacy launcher. Produced by provisionBrain and consumed by
 * aide_upgrade's brain preview and apply; no longer carried on `InitStep`. Each
 * change is applied only after the user says yes to it.
 */
export type BrainMigration = {
	staleSections: BrainStaleSectionOffer[];
	legacyLauncher: BrainLauncherOffer | null;
};

/**
 * Content-free summary of a `BrainMigration`: marker names and launcher
 * reasons only, never section or launcher bytes. Produced by buildBrainState's
 * callers; consumed by aide_info (`InfoResult.brainMigration`), which stays
 * small, and mirrored by aide_upgrade's brain result.
 */
export type BrainMigrationNotice = {
	staleSections: BrainSectionMarker[];
	legacyLauncher: LegacyLauncherReason[] | null;
};

/** What a brain change touches, or what a template read selects: one contract section, or the launcher. */
export type BrainChangeTarget = BrainSectionMarker | "launcher";

/**
 * Result of aide_upgrade's `category: "brain"`, discriminated on `outcome`.
 * `beforeHash` is the lowercase hex SHA-256 of `before` as UTF-8, so the agent
 * never computes a hash.
 */
export type BrainCategoryResult =
	/** Missing contract sections were inserted into brain.aide; lists their markers. */
	| { outcome: "inserted"; inserted: BrainSectionMarker[] }
	/** Inserted seed sections need adapting to this brain; `instructions` says how. */
	| { outcome: "adapt"; adapt: BrainSectionMarker[]; instructions: string }
	/** One previewed change: `before` is the exact text hashed into `beforeHash`, `after` the replacement. */
	| { outcome: "change"; target: BrainChangeTarget; before: string; after: string; beforeHash: string }
	/** The target section is absent from the file; `template` is the bundled section to insert. */
	| { outcome: "missing"; target: BrainSectionMarker; template: string; instructions: string }
	/** The hash-guarded change was written to brain.aide. */
	| { outcome: "applied"; target: BrainChangeTarget }
	/**
	 * A seeded brain note is a known older bundled version. `before` is the text the agent sent,
	 * unchanged; `after` is the bundled seed's text, frontmatter included, with edge blank lines
	 * dropped. Nothing is written by the tool: the user's yes and the agent's brain write apply it.
	 */
	| { outcome: "seed-change"; target: SeedSectionMarker; before: string; after: string; instructions: string }
	/** A seeded brain note already matches the bundled seed; there is nothing to change. */
	| { outcome: "seed-current"; target: SeedSectionMarker; instructions: string }
	/** A seeded brain note matches no bundled version, so it is the user's own text and is never offered. */
	| { outcome: "seed-customized"; target: SeedSectionMarker; instructions: string }
	/** The request was refused; `instructions` says why and what to do. */
	| { outcome: "refused"; instructions: string };

/**
 * Internal to aide_upgrade's brain category. `before` is the exact text hashed
 * into `beforeHash`; `after` is in the file's line ending; `text` is the whole
 * file with the change spliced in (not yet validated or written).
 */
export type BrainChangeOffer =
	| { kind: "offer"; target: BrainChangeTarget; before: string; after: string; text: string }
	| { kind: "refused"; instructions: string };

/**
 * One recorded outdated version of a bundled template section: the fingerprint
 * of its normalized text and the release it was seen in. A section is stale
 * when its fingerprint matches one of these and is not the current template's.
 * Consumed by provisionBrain's staleness check.
 */
export type OutdatedSectionVersion = {
	fingerprint: string;
	seenIn: string;
};

/**
 * Kebab-case marker of a required section whose contract role is `seed`: the
 * sections whose body is written into the brain as a note at their `seedPath`.
 * Derived from `brainContract`, so a new seed entry joins it automatically.
 */
export type SeedSectionMarker = Extract<(typeof brainContract)[number], { role: "seed" }>["marker"];

/**
 * How a note already in the brain relates to the bundled seed of its marker:
 * `"current"` (it is the bundled seed), `"outdated"` (it is a known older
 * bundled version, safe to offer for overwrite) or `"customized"` (it matches
 * neither, so it is the user's own text and is never offered).
 */
export type SeedNoteMatch = "current" | "outdated" | "customized";

/**
 * Where the npx package spec sits in an npx launcher's args. Both
 * `argsStart` and `specIndex` are absolute indexes into the launcher's `args`;
 * produced by `readNpxPackageSpec` (src/service/install/shared) and consumed by
 * provisionBrain's legacy-launcher check and aide_upgrade's aide pin move.
 */
export type NpxPackageSpec = {
	argsStart: number;
	specIndex: number;
	packageName: string;
	version: string | null;
	autoConfirm: boolean;
};

/**
 * A discovered brain root candidate returned by resolveBrainHints.
 * The agent presents these as suggestions and asks the user to confirm
 * or provide a different path.
 */
export interface BrainHint {
	/** How this path was discovered. */
	source: "env" | "sibling" | "conventional";
	/** Absolute path to the candidate brain root location. */
	path: string;
}

/**
 * The structured JSON result returned by aide_init.
 * No prose, no formatting — the agent interprets this and drives the conversation.
 */
export interface InitResult {
	/** The detected (or overridden) framework. */
	framework: FrameworkType;
	/** All init steps the agent should present and apply. */
	steps: InitStep[];
	/** Discovered brain root candidates for the brain interview. */
	brainHints: BrainHint[];
}

/**
 * Per-category group names for upgrade results.
 * The agent presents results grouped by category and lets the user confirm
 * or decline each category independently. `hooks` writes AIDE's own Claude Code
 * hook entries to `.claude/settings.local.json`, removes AIDE's entries from the
 * shared `.claude/settings.json`, and adds `.claude/settings.local.json` to
 * `.gitignore` when git does not ignore it. `reference` upgrades the tool and
 * hook reference pages under `.aide/reference/`, a category of its own, apart
 * from the methodology docs. `retired` lists files an earlier AIDE release
 * installed and the package no longer ships (today the `/aide:*` command
 * files), each judged against every released version of it; applying it
 * removes only the files that match one.
 */
export type UpgradeCategory =
	| "pointer-stub"
	| "methodology-docs"
	| "version-metadata"
	| "reference"
	| "agents"
	| "skills"
	| "retired"
	| "mcp"
	| "ide"
	| "readme"
	| "brain"
	| "hooks";

/**
 * Comparison status for a single file in an upgrade run.
 * `"matches"`, `"differs"`, `"missing"`, and `"malformed"` are comparison
 * outcomes returned by the dry-run phase. `"updated"`, `"created"`, and
 * `"unchanged"` are execution outcomes returned by applyFiles after the tool
 * has written (or confirmed) files during a category call — parallel to
 * init's `"created"` status. `"unchanged"` means the file already matched
 * canonical and no write was needed. `"malformed"` marks a config file that
 * cannot be parsed: the MCP config, the IDE config, the brain config, or a
 * hooks settings file (`.claude/settings.local.json` or `.claude/settings.json`,
 * which then stops the whole hooks category). `"retired"`, `"edited"` and
 * `"removed"` belong to the `retired` category: `"retired"` is a retired file
 * on disk whose bytes, line endings normalized, match a released version
 * (removable); `"edited"` is a retired file on disk that matches no released
 * version (kept and named, never removed), returned by both detection and
 * apply; `"removed"` is an apply outcome, the tool deleted the file.
 */
export type UpgradeFileStatus =
	| "matches"
	| "differs"
	| "missing"
	| "malformed"
	| "updated"
	| "created"
	| "unchanged"
	| "retired"
	| "edited"
	| "removed";

/** One file AIDE once installed and has retired, identified by the path it had in the releases that shipped it and the framework folder it was installed under. */
export interface RetiredFileEntry {
	/** Repo-relative path the file had in the releases that shipped it (e.g. `.claude/commands/aide/align.md`). */
	repoPath: string;
	/** Which framework folder the file was installed under. */
	hostDir: Extract<keyof FrameworkConfig, "commandDir" | "agentDir" | "skillDir">;
	/** Path under that folder, always with at least one folder segment (e.g. `aide/align.md`). */
	hostPath: string;
}

/** Fingerprints of every released version of each retired file, keyed by `RetiredFileEntry.repoPath`; each value is the sorted, de-duplicated lowercase hex SHA-256 of the file after CRLF to LF normalization. Built at build time from the release tags, shipped as `dist/retired.json`, never computed on the client. */
export type RetiredRecord = Record<string, string[]>;

/**
 * Result of comparing a single file against its canonical version.
 * For `differs` and `missing` statuses, `canonicalContent` carries the bytes
 * the agent should write. For `mcp` category files, `prescription` carries
 * the server entry to merge, `globalPackage` reports the global install beside
 * it, and `globalSwitch` reports an npx entry's switch to the global command.
 * A `hooks` result can carry `globalPackage`, `instructions` and `tip` (see the
 * fields).
 */
export interface UpgradeFileResult {
	/** Human-readable label for this file (e.g. filename or display name). */
	name: string;
	/** Absolute path on disk where this file lives (or would be written). */
	filePath: string;
	/** Comparison outcome. */
	status: UpgradeFileStatus;
	/** Category this file belongs to — used for grouping. */
	category: UpgradeCategory;
	/**
	 * Full canonical content to write — present for `differs` and `missing`,
	 * absent for `matches` and `malformed`. Stripped from the response after
	 * applyFiles writes the content to disk.
	 */
	canonicalContent?: string;
	/**
	 * MCP prescription — present for `mcp` category `differs` and `missing`
	 * results. The agent merges this entry into the existing config.
	 */
	prescription?: McpPrescription;
	/**
	 * Present only on the `mcp` result when the caller named a target version
	 * and the project's local aide entry is pinned older than it, unpinned, or
	 * pinned to a non-exact version. On a detection call it is the proposed move
	 * (status `differs`); on the mcp category call the tool writes it itself
	 * (status `updated`), or leaves the file untouched and sets `instructions`
	 * when it cannot. Never present together with `prescription`.
	 */
	pinMove?: McpPinMove;
	/**
	 * Present only on the `mcp` result when the aide entry launches through npx
	 * and no target version was named. On detection it has status `differs`; after
	 * a successful mcp category call the status is `updated`; on a refused call it
	 * is still `differs` with `instructions`. Never present together with
	 * `prescription` or `pinMove`.
	 */
	globalSwitch?: McpGlobalSwitch;
	/**
	 * Present only on the `mcp` result beside a `prescription` for a missing
	 * config or absent aide entry, so the agent installs the package before
	 * merging the entry. When `installed` is false the same result carries the
	 * install-first `instructions`. Also present on the `hooks` local result when
	 * the package is not installed globally (`installed` false, status `missing`,
	 * no `canonicalContent`), with the install-first `instructions`.
	 */
	globalPackage?: GlobalPackageStatus;
	/**
	 * An informational note on a file result. It is neither drift nor a
	 * prescription, and it never changes the summary counts. Set on the `hooks`
	 * local result when git tracks `.claude/settings.local.json`.
	 */
	tip?: string;
	/**
	 * What the agent must do or know next, set by whichever step produced it:
	 * - the IDE VS Code install command (e.g. `code --install-extension
	 *   <vsixPath>`), for a step that passes through applyFiles without being
	 *   written to disk;
	 * - the reason a pin move was refused (an unlocatable pin, or an npx entry
	 *   under the `aidemd-mcp` key with a target version);
	 * - the reason a switch to the global command was refused;
	 * - on the mcp `missing` result, or the absent-entry `differs` result, the
	 *   instruction to install the package first when it is not installed
	 *   globally;
	 * - on the hooks local result, the instruction to install the package
	 *   globally first, when it is not installed;
	 * - on each `malformed` hooks result, the stop naming the file and the parse
	 *   reason.
	 */
	instructions?: string;
	/**
	 * Marker names of the required sections absent from the brain config, in
	 * contract order. Present only on the brain category file result when the
	 * config is behind.
	 */
	missingSections?: BrainSectionMarker[];
	/**
	 * Marker names of the sections whose bytes match an outdated template
	 * version. Present only on the brain category file result. Names only,
	 * never section bytes.
	 */
	staleSections?: BrainSectionMarker[];
	/**
	 * Reasons the brain launcher is legacy. Present only on the brain category
	 * file result. Reasons only, never launcher bytes.
	 */
	legacyLauncher?: LegacyLauncherReason[];
}

/**
 * Per-category grouping of upgrade file results with a computed summary.
 * The agent uses the summary to skip all-matching categories and only present
 * drifted ones to the user.
 */
export interface UpgradeCategoryResult {
	/** The category these results belong to. */
	category: UpgradeCategory;
	/** All file results in this category. */
	files: UpgradeFileResult[];
	/** Counts for quick agent decision-making. */
	summary: {
		total: number;
		differs: number;
		missing: number;
		matches: number;
		/** Present after applyFiles — number of files updated (were differs). */
		updated?: number;
		/** Present after applyFiles — number of files created (were missing). */
		created?: number;
		/** Present after applyFiles — number of files already current (were matches). */
		unchanged?: number;
	};
}

/**
 * Structured JSON result returned by aide_upgrade.
 * No prose, no formatting — the agent interprets this and drives the
 * per-category confirmation flow.
 */
export interface UpgradeResult {
	/** The detected (or overridden) framework. */
	framework: FrameworkType;
	/** All category results, in canonical order. */
	categories: UpgradeCategoryResult[];
}

/** A node in the hierarchical TUI tree. */
export type TreeNode =
	| { kind: "dir"; path: string; children: TreeNode[] }
	| { kind: "file"; file: AideFile };

/**
 * The canonical MCP-server entry shape consumed by the shared `writeMcpEntry` helper.
 * Represents a single server entry under `mcpServers[<key>]` in `.mcp.json`.
 * Also used by `buildBrainState` when comparing the parsed `brain.aide` expected
 * entry against the actual entry in the host's `.mcp.json`.
 */
export type McpServerEntry = {
	command: string;
	/**
	 * Args typed `(string | null)[]` to match the broadened parser contract.
	 * Null entries are unwired-slot signals forwarded verbatim from brain.aide;
	 * sync refuses to write null-bearing entries.
	 */
	args: (string | null)[];
};

/**
 * Why a present `brain.aide` falls short of the contract. This is the
 * "present but falls short" detail and never means absence: an absent file is
 * `no-brain-aide`, not a fault.
 *
 * - `missing-sections` - every present marker pair is sound but one or more
 *   whole required pairs are absent. `sections` is non-empty, in contract order.
 * - `malformed` - the frontmatter or body is unusable; `reason` names the
 *   exact field, parse error or violating marker.
 */
export type BrainAideFault =
	| { kind: "missing-sections"; sections: BrainSectionMarker[] }
	| { kind: "malformed"; reason: string };

/**
 * Precondition state of the host's brain, returned as a five-state tagged
 * union so the orchestrator can branch on each case and compose targeted
 * remediation prose. `buildBrainState` is the single source of this value;
 * both `aide_brain` and `aide_info` consume the same plain-data shape without
 * re-deriving detection logic.
 *
 * Discriminant invariants:
 *
 * - `ok` - `.aide/config/brain.aide` parsed successfully and the host's `.mcp.json`
 *   `mcpServers.brain` entry matches the parsed/interpolated `mcpServerConfig`.
 *   Carries `name` (the user-declared descriptive label from brain.aide -
 *   descriptive only, never dispatched on by any code) and `hints`.
 *
 * - `no-brain-aide` - the file is absent (ENOENT), and only that. A present file
 *   that cannot be read is `brain-aide-invalid`, never this status. There is
 *   nothing to read a label from. Carries only `hints` - no `name`.
 *   Remediation: the `aide-brain` config flow.
 *
 * - `brain-aide-invalid` - the file is present but falls short of the contract:
 *   missing sections, malformed frontmatter, malformed body, or unreadable. Carries the
 *   `fault` detail and `hints` - no `name`. Remediation: missing sections are
 *   inserted with `aide_upgrade` `category: "brain"`; a malformed file is fixed by hand.
 *
 * - `no-mcp-entry` - brain.aide parsed successfully, but the host's `.mcp.json`
 *   cannot be read (ENOENT or any I/O failure), cannot be parsed as JSON, or has
 *   no `mcpServers.brain` key. Carries `name` (from the parsed brain.aide) and
 *   `hints`. Remediation: run sync with the launcher the project's `aide` MCP entry uses.
 *
 * - `mcp-drift` - brain.aide parsed, `.mcp.json` has a `brain` entry, but the
 *   entry's `command` or `args` differ from the parsed/interpolated
 *   `mcpServerConfig`. Drift is detected by structural comparison (string equality
 *   on `command`; element-by-element equality on `args`). Carries `name` and
 *   `hints`. Remediation: run sync with the launcher the project's `aide` MCP entry uses.
 *
 * `hints` is populated unconditionally on every state - the orchestrator may
 * surface candidate brain root locations on `no-brain-aide` (fresh project) just as
 * much as on `mcp-drift`. No state carries `rootPath`, `connector`, `entryFile`,
 * `tools`, or `backend` - those fields are retired. Path validity is the
 * launcher's problem at MCP server startup.
 */
export type BrainState =
	| {
			status: "ok";
			/** User-declared descriptive label from brain.aide (e.g. `"obsidian"`). Descriptive only - no code branches on this value. */
			name: string;
			/** Candidate brain root locations for orchestrator remediation suggestions. */
			hints: BrainHint[];
	  }
	| {
			status: "no-brain-aide";
			/** Candidate brain root locations for orchestrator remediation suggestions. */
			hints: BrainHint[];
	  }
	| {
			status: "brain-aide-invalid";
			/** What the present file is missing or what makes it malformed. */
			fault: BrainAideFault;
			/** Candidate brain root locations for orchestrator remediation suggestions. */
			hints: BrainHint[];
	  }
	| {
			status: "no-mcp-entry";
			/** User-declared descriptive label from brain.aide. Carried so the orchestrator can name the wired brain in remediation prose. */
			name: string;
			/** Candidate brain root locations for orchestrator remediation suggestions. */
			hints: BrainHint[];
	  }
	| {
			status: "mcp-drift";
			/** User-declared descriptive label from brain.aide. Carried so the orchestrator can name the wired brain in remediation prose. */
			name: string;
			/** Candidate brain root locations for orchestrator remediation suggestions. */
			hints: BrainHint[];
	  };

/**
 * The structured JSON result returned by `aide_brain` — the runtime brain
 * entry-point tool.
 *
 * - `status` mirrors `BrainState["status"]` exactly, so an agent that already
 *   saw boot-time brain state from `aide_info` does not learn new terms.
 * - `instructions` is always non-empty. On `"ok"`, it is the requested section's
 *   text. On a remediation branch it is prose composed by the server directing
 *   the agent to surface a wiring prompt to the user. A readable non-ok config
 *   can still return a section. A response with `status: "ok"` and empty
 *   `instructions` is a forbidden state.
 * - `found` says what `instructions` carries.
 * - `purpose` is the requested section's one-line purpose from the published
 *   `brainContract`; present only when `found` is true, absent on every
 *   remediation branch.
 */
export type BrainToolResult = {
	status: BrainState["status"];
	instructions: string;
	/**
	 * True only when `instructions` is the requested section's verbatim bytes;
	 * false on every remediation branch. Never derived from `status`.
	 */
	found: boolean;
	/**
	 * The requested section's one-line purpose, read from the published
	 * `brainContract` entry for that marker (never from the user's brain.aide).
	 * Present only when `found` is true; the key is absent on every remediation
	 * branch.
	 */
	purpose?: string;
};

/**
 * Result of an `aide_brain` template read. Produced by the template mode of
 * `aide_brain`; consumed by the agent and the `aide-brain-author` skill as the
 * worked example for one contract section or the launcher. Carries no `status`
 * and no `found`: the answer does not depend on the host's config.
 */
export type BrainTemplateResult = {
	/** The bundled template's verbatim bytes for one contract section (strictly between its markers) or for the launcher (the frontmatter region). */
	template: string;
	/** That section's contract purpose, or the launcher purpose. */
	purpose: string;
};

/**
 * One section in an `aide_brain` contract listing. Produced by the contract
 * mode of `aide_brain`; consumed by the agent and the `aide-brain-author`
 * skill. Carries no `field`, no `seedPath` and no text.
 */
export type BrainContractSection = {
	marker: BrainSectionMarker;
	role: BrainSectionContractEntry["role"];
	purpose: BrainSectionContractEntry["purpose"];
};

/**
 * Result of an `aide_brain` contract listing. Produced by the contract mode of
 * `aide_brain`; consumed by the agent and the `aide-brain-author` skill.
 */
export type BrainContractListing = {
	/** Every contract section, in contract order. */
	sections: BrainContractSection[];
};

/**
 * What the structural check found at a draft path. Produced by the draft
 * validation mode of `aide_brain`; consumed by the agent and the
 * `aide-brain-author` skill. The fault arm reuses the host check's
 * `BrainAideFault` vocabulary unchanged.
 */
export type BrainDraftFinding = { kind: "valid" } | { kind: "absent" } | BrainAideFault;

/**
 * Result of an `aide_brain` draft validation, discriminated on `outcome` (the
 * discriminant `BrainCategoryResult` already uses). `fault` is carried only on
 * `invalid`, so a found flag can never disagree with the text.
 *
 * - `valid` - the draft passes the structural check.
 * - `invalid` - the draft is present but falls short; `fault` says how.
 * - `absent` - nothing exists at the draft path.
 * - `refused` - the path is outside the project; nothing was read.
 */
export type BrainDraftResult =
	| { outcome: "valid"; instructions: string }
	| { outcome: "invalid"; fault: BrainAideFault; instructions: string }
	| { outcome: "absent"; instructions: string }
	| { outcome: "refused"; instructions: string };

/**
 * Result returned by aide_info — the passive boot-time reporter.
 *
 * Returns three independent top-level fields, each covering a distinct concern:
 * - `serverVersion` + `outdated`: staleness of installed AIDE artifacts against
 *   the canonical manifest shipped with this npm package. Soft notification —
 *   the pipeline can run even when artifacts are stale.
 * - `brain`: precondition state of the host's brain MCP setup. Hard
 *   gate — the orchestrator halts and directs the user to run `/aide` when
 *   `status` is anything other than `"ok"`; the inline-recovery flow detects
 *   the broken state and prompts the user to resolve it.
 * - `brainMigration`: whether the brain config carries stale sections or a
 *   legacy launcher. Soft notice, independent of `brain`, never a gate.
 *
 * The fields are structurally independent: the orchestrator reads each
 * field in isolation and applies a different policy to each.
 */
export interface InfoResult {
	/** The npm package version of the installed aide MCP server. */
	serverVersion: string;
	/**
	 * Artifact keys whose sourceCommit differs between local and canonical,
	 * plus `hooks` when the project's Claude Code hooks are missing or differ
	 * from what the running version installs (judged as the upgrade judges them).
	 */
	outdated: string[];
	/**
	 * A soft notice, independent of `outdated`. It is null when not applicable
	 * or unknown.
	 */
	behind: BehindNotice | null;
	/** Precondition state of the host's brain. */
	brain: BrainState;
	/**
	 * A soft notice, independent of `brain`, and never a gate. It names the stale
	 * sections and legacy launcher reasons in the brain config and carries no
	 * section or launcher bytes. It is null when nothing is stale or the config
	 * cannot be checked.
	 */
	brainMigration: BrainMigrationNotice | null;
}

/** A single symbol match returned by aide_inspect. */
export interface InspectHit {
	/** Symbol name as declared in source. */
	name: string;
	/** Symbol kind — one of "function", "method", "arrow", "class", "interface", "type-alias". */
	kind: string;
	/** Path relative to project root, POSIX-normalized. */
	file: string;
	/** 1-based line number where the symbol is declared. */
	line: number;
	/**
	 * Full declaration text truncated before the body — no curly braces from
	 * function/class bodies. Type aliases include the full text up to the `=`
	 * assignment.
	 */
	signature: string;
	/** Parsed JSDoc block, or null when no JSDoc is present. */
	jsdoc: {
		/** Text before any `@` tag. */
		description: string;
		/** Each `@tag text` pair extracted from the JSDoc block. */
		tags: Array<{ tag: string; text: string }>;
	} | null;
}

/** Result returned by aide_inspect — an array because a name may match in multiple files. */
export type InspectResult = {
	hits: InspectHit[];
};

/**
 * The three pipeline ephemerals aide_cleanup may remove; nothing else is ever
 * a removal target. session.aide is deliberately not a member — it is the
 * project-wide session log and survives every cleanup call.
 */
export type CleanupEphemeral = "plan.aide" | "todo.aide" | "brief.aide";

/**
 * One unchecked item: the file it sits in, its 1-based line number, and the
 * item text after the checkbox marker, trimmed.
 */
export type OpenCheckbox = {
	file: CleanupEphemeral;
	line: number;
	text: string;
};

/**
 * Why aide_cleanup refused to touch a module. A typed union rather than a
 * string so a refusal can never omit the unchecked items it must name.
 */
export type CleanupRefusal =
	/** The named path resolves outside the project root (via `..`, an absolute path, or a symlink or junction). */
	| { kind: "outside-root" }
	/** Nothing exists at the named path. */
	| { kind: "missing" }
	/** The named path is a file or other non-directory. */
	| { kind: "not-a-directory" }
	/** An ephemeral name exists but is not a regular file (directory, symlink). */
	| { kind: "not-a-file"; file: CleanupEphemeral }
	/** The folder holds none of plan.aide, todo.aide or brief.aide, so there is nothing to remove. */
	| { kind: "no-ephemerals" }
	/**
	 * brief.aide is present with no plan.aide; a brief is removed only together
	 * with its plan, whatever the brief records. `items`
	 * lists any unchecked todo.aide items in line order and is empty when there
	 * is no todo.aide or it is fully checked.
	 */
	| { kind: "brief-without-plan"; items: OpenCheckbox[] }
	/** With no plan.aide, the only file present is a todo.aide with no checkboxes and no recorded status, so nothing shows its cycle closed. */
	| { kind: "todo-without-checkboxes" }
	/** plan.aide exists with no checkbox and no recorded status, so completion cannot be verified. */
	| { kind: "plan-without-checkboxes" }
	/**
	 * At least one of plan.aide, todo.aide, brief.aide records proposed or approved, so the
	 * work is not closed. `files` names each such file with its recorded status;
	 * `items` lists the open plan and todo items, plan first.
	 */
	| { kind: "open-status"; files: { file: CleanupEphemeral; status: string }[]; items: OpenCheckbox[] }
	/** A plan, todo or brief records completed while checkbox items are still open. `items` is non-empty. */
	| { kind: "completed-with-open-items"; items: OpenCheckbox[] }
	/** A file's recorded status is not a value of the lifecycle; `detail` says what it holds. */
	| { kind: "invalid-status"; file: CleanupEphemeral; detail: string }
	/** At least one unchecked item. `items` is non-empty: plan.aide items first, then todo.aide items, each in line order. */
	| { kind: "unchecked-items"; items: OpenCheckbox[] };

/**
 * Result returned by aide_cleanup. Every variant carries `module`, the module
 * path as displayed to the caller: POSIX-separated and relative to the root
 * (`"."` for the root itself). For `outside-root` it is the caller's input verbatim.
 */
export type CleanupResult =
	/** Real call succeeded. `files` lists what was removed, in removal order. */
	| { kind: "removed"; module: string; files: CleanupEphemeral[] }
	/** Dry run. `files` is exactly what the real call would remove against the same state. */
	| { kind: "would-remove"; module: string; files: CleanupEphemeral[] }
	/** Preconditions failed. Nothing was touched. */
	| { kind: "refused"; module: string; refusal: CleanupRefusal }
	/** A removal failed partway: names what is gone, what is left, and the underlying error message. */
	| {
			kind: "incomplete";
			module: string;
			removed: CleanupEphemeral[];
			remaining: CleanupEphemeral[];
			error: string;
	  };

/**
 * The `mcpServerConfig` block parsed from `brain.aide` frontmatter. Kept as a
 * separate type from `McpServerEntry` because `args` is `(string | null)[]` at
 * parse time — every element is either a fully-formed argument string OR YAML
 * null. A null at any index is the explicit unwired-slot signal, replacing the
 * retired literal-sentinel design (no `<BRAIN_PATH>`, `<API_TOKEN>`, magic
 * UUIDs, or other string sentinels are recognized at any layer). The parser
 * preserves null entries verbatim at their original indexes; downstream
 * consumers branch on null structurally per their own contracts: sync refuses
 * to proceed when any arg is null, `buildBrainState` maps any null entry to
 * the `no-mcp-entry` semantic, and `interpolateArgs` passes null through
 * unchanged at its original index. Callers must run `interpolateArgs` before
 * writing the entry to `.mcp.json` — the post-interpolation shape that sync
 * writes is `McpServerEntry`, which carries `args: string[]` and only ever
 * holds fully-resolved values. Consumed by `parseBrainAide` (parsing and
 * validation) and `interpolateArgs` (substitution).
 */
export type BrainAideMcpServerConfig = {
	command: string;
	args: (string | null)[];
};

/**
 * The two-field parsed frontmatter of a `brain.aide` file. Format reference:
 * `.aide/docs/brain-aide.md`. Validated by `parseBrainAide`; a missing or
 * wrong-typed field, or the presence of any deprecated field (`connector`,
 * `rootPath`, `entryFile`, `tools`), produces a `malformed-frontmatter` result
 * rather than a partial config.
 *
 * `name` is descriptive metadata — a user-supplied label that surfaces in
 * `aide_info` output. It is never branched on by any package code; different
 * brains may share names without affecting behavior.
 *
 * `mcpServerConfig.args` is `(string | null)[]` — every element is either a
 * fully-formed argument string OR YAML null. A null at any index is the
 * explicit unwired-slot signal; the parser preserves null entries verbatim at
 * their original indexes through to consumers. Downstream consumers
 * (`cli/sync`'s null-refusal, `buildBrainState`'s null-detection,
 * `interpolateArgs`'s null-passthrough) branch on null structurally.
 *
 * Consumed by `buildBrainState`, the brain tool, `provisionBrain`, and
 * `cli/sync`.
 */
export type BrainAideConfig = {
	/** User-supplied descriptive label for the brain; never dispatched on by the package. */
	name: string;
	/**
	 * MCP server configuration, with args typed `(string | null)[]`. String elements
	 * may contain `${name}` placeholders resolved by `interpolateArgs`; null elements
	 * are unwired-slot signals that pass through unchanged at their original index.
	 */
	mcpServerConfig: BrainAideMcpServerConfig;
};

/**
 * The brain config's optional board location as `parseBrainAide` read it from the
 * frontmatter (observer brief commitment 112), consumed by the observer's board reader.
 */
export type BrainKanbanField =
	| {
			/** The `kanban` field is present and well-formed. */
			state: "declared";
			/** The board's source kind; only the brain's kanban folder is supported. */
			source: "folder";
			/** Absolute path of the brain's kanban folder, or YAML null while unwired (the typed unwired-slot signal, never a string sentinel). */
			path: string | null;
	  }
	| {
			/** The `kanban` field is present but faulty. */
			state: "malformed";
			/** The faulty key. */
			field: "kanban" | "kanban.source" | "kanban.path";
			/** What is wrong, in words that follow the field name. */
			fault: string;
	  };

/**
 * Tagged-result union returned by `parseBrainAide` and `parseBrainAideFromString`.
 * The discriminant is `kind`. Consumers narrow on `kind` to handle each outcome.
 * The required sections, their order and their marker names come from
 * `brainContract` (`src/service/brainContract`); this type derives from it and
 * never restates the list.
 *
 * - `"ok"` - the file was found, frontmatter parsed cleanly, all required fields
 *   validated, and the body carried every contract section in order. `name` and
 *   `mcpServerConfig` are the flattened frontmatter fields sitting as siblings of
 *   the section fields. Each section field carries the verbatim bytes between its
 *   opening marker and matching closing marker, with no substitution. Bytes
 *   outside any marker pair are silently ignored. The optional `kanban` field
 *   (`BrainKanbanField`) carries the frontmatter's board location when present.
 *
 * - `"missing"` - `.aide/config/brain.aide` does not exist at the given root
 *   (ENOENT only).
 *
 * - `"unreadable"` - the file exists but could not be read (EACCES, EISDIR, any
 *   non-ENOENT I/O failure). `reason` names the read error. Consumers treat it as
 *   a fault, never as absence.
 *
 * - `"malformed-frontmatter"` - the file exists but its YAML frontmatter could
 *   not be parsed, a required field is absent or wrong-typed, or a deprecated
 *   field is present. `reason` names the exact field or parse error.
 *
 * - `"malformed-body"` - frontmatter is valid but a present marker pair is
 *   structurally unsound: unknown or mistyped marker token, unmatched opening or
 *   closing marker (a half-present pair), wrong section order, or nested
 *   markers. `reason` names the violating marker. Wholly absent pairs are not
 *   this kind; they are `"missing-sections"`.
 *
 * - `"missing-sections"` - every present marker pair is structurally sound and
 *   one or more whole pairs are absent. `sections` is non-empty and in contract
 *   order. The present sections' bytes are carried verbatim in `present`
 *   (absent ones are left out of the record), and `name` and `mcpServerConfig`
 *   are carried exactly as on `"ok"`, so an old-shape file can still be checked
 *   for stale sections and a legacy launcher. The optional `kanban` field is
 *   carried exactly as on `"ok"`.
 */
export type ParseBrainAideResult =
	| ({
			kind: "ok";
			/** User-supplied descriptive label from brain.aide frontmatter; never dispatched on by the package. */
			name: string;
			/** MCP server configuration from brain.aide frontmatter, with args that may contain `${name}` placeholders. */
			mcpServerConfig: BrainAideMcpServerConfig;
			/** The frontmatter's optional board location; the key is absent when the frontmatter has no `kanban` field. A malformed field is reported here and never changes `kind`. */
			kanban?: BrainKanbanField;
	  } & Record<BrainSectionField, string>)
	| { kind: "missing" }
	| { kind: "unreadable"; reason: string }
	| { kind: "malformed-frontmatter"; reason: string }
	| { kind: "malformed-body"; reason: string }
	| {
			kind: "missing-sections";
			sections: BrainSectionMarker[];
			/** User-supplied descriptive label from brain.aide frontmatter; never dispatched on by the package. */
			name: string;
			/** MCP server configuration from brain.aide frontmatter, carried exactly as on `"ok"`. */
			mcpServerConfig: BrainAideMcpServerConfig;
			/** The frontmatter's optional board location; the key is absent when the frontmatter has no `kanban` field. A malformed field is reported here and never changes `kind`. */
			kanban?: BrainKanbanField;
			/** Verbatim bytes between the markers of every section that is present; absent sections are left out. */
			present: Partial<Record<BrainSectionField, string>>;
	  };

/**
 * One marker token located in the brain.aide body by the parser's scan.
 * Consumed only by `src/service/parseBrainAide/extractMarkerSections`.
 */
export type LocatedMarker = {
	/** Whether the token is an opening or a closing marker. */
	tokenKind: "open" | "close";
	/** The contract marker name the token belongs to. */
	marker: BrainSectionMarker;
	/** The token text exactly as written in the body. */
	text: string;
	/** Character index of the token in the body. */
	index: number;
};

/**
 * Outcome of the marker walk over the brain.aide body: every section's bytes,
 * a structural violation, or the whole pairs that are absent. Consumed only by
 * `src/service/parseBrainAide/extractMarkerSections`.
 */
export type SectionExtraction =
	| ({ kind: "ok" } & Record<BrainSectionField, string>)
	| { kind: "malformed-body"; reason: string }
	| {
			kind: "missing-sections";
			sections: BrainSectionMarker[];
			/** Verbatim bytes between the markers of every section that is present; absent sections are left out. */
			present: Partial<Record<BrainSectionField, string>>;
	  };

/** One `args` item of a brain.aide `mcpServerConfig` located in the frontmatter region: its whole source line and its parsed value. */
export type ArgLine = { start: number; end: number; value: string | null };

/** The aide entry's package-spec argument located in the raw MCP config text: `start` and `end` are the offsets of the whole JSON string token, quotes included, and `value` is its decoded string. Produced and consumed inside aide_upgrade's pin move. */
export type PinToken = { start: number; end: number; value: string };

/** The byte offsets of one JSON value (a whole string token including quotes, or an array from `[` through `]`) in the raw MCP config text. Produced and consumed inside aide_upgrade's switch to the global command. */
export type TokenRange = { start: number; end: number };
