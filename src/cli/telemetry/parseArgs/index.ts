/** The four telemetry subcommands a human can type. */
export type TelemetryCommand = "on" | "off" | "status" | "reset";

/** What `parseArgs` decided: a subcommand to run, or a usage error. */
export type ParsedTelemetryArgs = { kind: TelemetryCommand } | { kind: "usage" };

const COMMANDS: readonly TelemetryCommand[] = ["on", "off", "status", "reset"];

/**
 * Reads the words typed after `aidemd-mcp telemetry`.
 *
 * No words means `status`. Exactly one word that names a subcommand runs it.
 * Anything else — an unknown word, extra words, a flag — is a usage error.
 *
 * @param args The words after the verb, in order.
 */
export default function parseArgs(args: string[]): ParsedTelemetryArgs {
	if (args.length === 0) return { kind: "status" };
	if (args.length > 1) return { kind: "usage" };
	const match = COMMANDS.find((command) => command === args[0]);
	return match === undefined ? { kind: "usage" } : { kind: match };
}
