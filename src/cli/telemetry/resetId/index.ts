import consentResetId from "@/service/telemetry/consent/resetId/index.js";

/**
 * `aidemd-mcp telemetry reset`: replaces the install id with a new random one
 * and says so in one line. The on or off choice is left as it was.
 *
 * @param write Line writer for stdout.
 */
export default async function resetId({ write }: { write: (line: string) => void }): Promise<number> {
	await consentResetId();
	write("Install id reset: later pings cannot be linked to earlier ones.");
	return 0;
}
