import consentTurnOn from "@/service/telemetry/consent/turnOn/index.js";
import describeSwitch from "@/cli/telemetry/describeSwitch/index.js";

/**
 * `aidemd-mcp telemetry on`: asks consent to turn telemetry on and says what
 * happened in one line. Typing it counts as seeing the notice; it is refused
 * (naming the deciding switch, exit 1) in CI, without a terminal, or while an
 * off switch is still set in this shell.
 *
 * @param interactive Whether stdout is a terminal.
 * @param write Line writer for stdout.
 */
export default async function turnOn({
	interactive,
	write,
}: {
	interactive: boolean;
	write: (line: string) => void;
}): Promise<number> {
	const result = await consentTurnOn({ interactive });
	if (result.outcome === "refused") {
		write(`Telemetry stays off: ${describeSwitch(result.decidedBy)}.`);
		return 1;
	}
	write("Telemetry is on.");
	return 0;
}
