import consentTurnOff from "@/service/telemetry/consent/turnOff/index.js";

/**
 * `aidemd-mcp telemetry off`: turns telemetry off and says so in one line.
 * Allowed everywhere.
 *
 * @param write Line writer for stdout.
 */
export default async function turnOff({ write }: { write: (line: string) => void }): Promise<number> {
	await consentTurnOff();
	write("Telemetry is off.");
	return 0;
}
