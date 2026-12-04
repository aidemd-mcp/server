import type { ObserverEvent } from "@/types/index.js";
import type { ToolName } from "@/util/toolNames/index.js";

/** Why the setting is off: a human turned it off, or an env switch seen by an AIDEMD process forced it off. */
export type DisabledBy = "user" | "do-not-track" | "aidemd-disabled";

/** The per-user telemetry setting persisted in `telemetry.json` (schema version 1). */
export type TelemetrySetting = {
	version: 1;
	noticeShownAt: string | null;
	enabled: boolean;
	enabledSince: string | null;
	disabledBy: DisabledBy | null;
	installId: string | null;
	lastHandledDay: string | null;
};

/** The row of the send-decision table that decided the answer, named so status can explain itself. */
export type DecidedBy =
	| "do-not-track"
	| "aidemd-disabled"
	| "ci"
	| "non-interactive"
	| "notice-not-shown"
	| "notice-this-run"
	| "setting-off"
	| "setting-on";

/** The decision rows that block every consent write as well as every send (rows 1-4). */
export type BlockingSwitch = Extract<DecidedBy, "do-not-track" | "aidemd-disabled" | "ci" | "non-interactive">;

/** The answer to "may this process send": allowed only when the setting is on and nothing blocks it. */
export type Decision =
	| { allowed: true; decidedBy: "setting-on" }
	| { allowed: false; decidedBy: Exclude<DecidedBy, "setting-on"> };

/** What recording the notice as shown did. */
export type NoticeOutcome =
	| { outcome: "recorded" }
	| { outcome: "already-shown" }
	| { outcome: "refused"; decidedBy: BlockingSwitch };

/** What turning telemetry on did. */
export type TurnOnOutcome =
	| { outcome: "turned-on" }
	| { outcome: "already-on" }
	| { outcome: "refused"; decidedBy: BlockingSwitch };

/** The host agent family, from the MCP client's name. */
export type AgentKind = "claude-code" | "cursor" | "other";

/** One day's tool-call tally as read from disk: raw tool names (not yet folded into `unknown`) and agent counts. */
export type DayTally = {
	toolCalls: Record<string, number>;
	agents: Record<AgentKind, number>;
};

/** A pipeline phase name, derived from the observer event schema so the payload keys cannot drift from it. */
export type PhaseName = Extract<ObserverEvent, { kind: "phase_started" }>["phase"];

/** A QA verdict as the event schema reports it. */
export type QaVerdict = "passed" | "issues";

/** Coarse length of one session. */
export type SessionLengthBucket = "<5m" | "5-15m" | "15-60m" | "1-3h" | "3h+";

/** Coarse count of phases run in one session. */
export type PhasesPerSessionBucket = "0" | "1-2" | "3-5" | "6-10" | "11+";

/** Coarse duration of one timed phase run. */
export type PhaseDurationBucket = "<1m" | "1-5m" | "5-15m" | "15-60m" | "60m+";

/** A payload key for tool-call counts: a registered tool name, or `unknown` for anything else. */
export type ToolCallKey = ToolName | "unknown";

/** One day's usage as fixed counts and buckets; every key is always present and zero-filled. */
export type UsageCounts = {
	sessions: number;
	phases: Record<PhaseName, number>;
	qa: Record<QaVerdict, number>;
	toolCalls: Record<ToolCallKey, number>;
	agents: Record<AgentKind, number>;
	sessionLength: Record<SessionLengthBucket, number>;
	phasesPerSession: Record<PhasesPerSessionBucket, number>;
	phaseDurations: Record<PhaseName, Record<PhaseDurationBucket, number>>;
};

/** How AIDEMD was launched: from the npm global install, through npx, or anything else. */
export type LaunchKind = "global" | "npx" | "other";

/** The operating system family; anything other than the three supported platforms reads `other`. */
export type OsName = "win32" | "darwin" | "linux" | "other";

/** The runtime facts the envelope carries: AIDEMD version, launch kind, OS and the Node major version. */
export type RuntimeFacts = {
	aidemdVersion: string;
	launch: LaunchKind;
	os: OsName;
	node: number;
};

/**
 * The daily ping, payload schema version 1: the contract with the AIDEMD Cloud listener.
 * `Id` is `string` when sent and `string | null` for the status preview before an id exists.
 */
export type UsagePayload<Id extends string | null = string> = {
	schema: 1;
	installId: Id;
	day: string;
} & RuntimeFacts &
	UsageCounts;

/** One session's records as the composition hands them to countUsage. */
export type SessionEvents = {
	sessionId: string;
	events: ObserverEvent[];
};

/** The callback sendPing receives to build one day's payload; handed in by the observer so telemetry never imports the event readers. */
export type ComposePing = (input: { day: string; installId: string }) => Promise<UsagePayload>;

/** Why a post failed: timed out, could not connect or answered non-2xx. */
export type PingErrorCode = "TIMEOUT" | "UNREACHABLE" | "REJECTED";

/** The outcome of one post to the listener; failures are returned, never thrown. */
export type PingResult =
	| { data: { status: number }; error?: never }
	| { data?: never; error: { code: PingErrorCode; message: string } };

/** What sendPing's per-day loop did: one entry per day it handled, and what stopped it early, if anything. */
export type SendReport = {
	days: { day: string; outcome: "sent" | "failed" | "empty" | "switched-off" }[];
	stoppedBy: DecidedBy | "claim-failed" | "compose-failed" | null;
};
