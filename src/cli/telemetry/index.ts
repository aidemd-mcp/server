import persistOffSwitch from "@/service/telemetry/consent/persistOffSwitch/index.js";
import parseArgs from "./parseArgs/index.js";
import formatUsage from "./formatUsage/index.js";
import turnOn from "./turnOn/index.js";
import turnOff from "./turnOff/index.js";
import resetId from "./resetId/index.js";
import showStatus from "./showStatus/index.js";

/**
 * `aidemd-mcp telemetry [on|off|status|reset]`: the human's channel to usage
 * telemetry. Changes or explains the per-user setting and shows the exact next
 * payload; writes nothing but the setting.
 *
 * Exit-code contract:
 * - 0 on a completed subcommand.
 * - 1 on a usage error, or when `on` is refused (the refusing switch is named).
 *
 * Returns the code and never calls `process.exit`; the command table does.
 *
 * @param args        The words after the verb.
 * @param write       Line writer for stdout; defaults to `process.stdout.write`.
 * @param interactive Whether stdout is a terminal; defaults to `process.stdout.isTTY`.
 * @param now         The current time; defaults to `new Date()`.
 */
export default async function runTelemetry({
	args,
	write = (line) => process.stdout.write(line + "\n"),
	interactive = process.stdout.isTTY === true,
	now = new Date(),
}: {
	args: string[];
	write?: (line: string) => void;
	interactive?: boolean;
	now?: Date;
}): Promise<number> {
	// Step 1 — Persist an off switch seen in this shell. Awaited: the process exits
	// as soon as the subcommand returns, and status must print the off it just wrote.
	await persistOffSwitch();

	// Step 2 — Parse the words; anything unrecognised is a usage error.
	const parsed = parseArgs(args);
	if (parsed.kind === "usage") {
		write(formatUsage());
		return 1;
	}

	// Step 3 — Dispatch to the one subcommand.
	if (parsed.kind === "on") return turnOn({ interactive, write });
	if (parsed.kind === "off") return turnOff({ write });
	if (parsed.kind === "reset") return resetId({ write });
	return showStatus({ interactive, write, now });
}
