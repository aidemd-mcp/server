import type { BlockingSwitch } from "@/service/telemetry/types/index.js";

const SWITCH_NAMES: Record<BlockingSwitch, string> = {
	"do-not-track": "DO_NOT_TRACK",
	"aidemd-disabled": "AIDEMD_TELEMETRY_DISABLED",
	ci: "CI",
	"non-interactive": "a non-interactive caller",
};

/** The refusal message the telemetry write routes answer with, naming the switch set in the observer's own environment. */
export default function describeRefusedSwitch({ decidedBy }: { decidedBy: BlockingSwitch }): string {
	return `Telemetry stays off: ${SWITCH_NAMES[decidedBy]} is set for the observer.`;
}
