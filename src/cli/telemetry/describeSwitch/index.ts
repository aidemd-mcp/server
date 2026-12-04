import type { DecidedBy } from "@/service/telemetry/types/index.js";

const LABELS: Record<DecidedBy, string> = {
	"do-not-track": "DO_NOT_TRACK is set",
	"aidemd-disabled": "AIDEMD_TELEMETRY_DISABLED is set",
	ci: "CI detected",
	"non-interactive": "not an interactive terminal",
	"notice-not-shown": "notice not shown yet",
	"notice-this-run": "notice shown today",
	"setting-off": "per-user setting: off",
	"setting-on": "per-user setting: on",
};

/**
 * The human label of the send-decision row that decided an answer.
 *
 * @param decidedBy The row of the decision table that decided.
 */
export default function describeSwitch(decidedBy: DecidedBy): string {
	return LABELS[decidedBy];
}
