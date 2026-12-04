import detectCi from "@/service/telemetry/consent/shared/detectCi/index.js";
import findForcedOff from "@/service/telemetry/consent/shared/findForcedOff/index.js";
import type { BlockingSwitch } from "@/service/telemetry/types/index.js";

/** Rows 1-4 of the send decision in order: the two env switches, CI, then a non-interactive run; null when none blocks. */
export default function findBlockingSwitch({ interactive, env }: { interactive: boolean; env: NodeJS.ProcessEnv }): BlockingSwitch | null {
	const forced = findForcedOff(env);
	if (forced !== null) return forced;
	if (detectCi(env)) return "ci";
	if (!interactive) return "non-interactive";
	return null;
}
