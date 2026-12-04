import { mkdir } from "node:fs/promises";
import type { TelemetryPaths } from "../types/index.js";
import resolveTelemetry from "../resolveTelemetry/index.js";

/**
 * Create the telemetry tally folder (and with it the app-data root and the
 * `telemetry` folder) when missing, then return the resolved paths. Creates no
 * file: the setting file belongs to consent. Any filesystem error other than
 * "already exists" propagates.
 */
export default async function createTelemetry(): Promise<TelemetryPaths> {
	const paths = resolveTelemetry();

	// Recursive mkdir is a no-op when the folder already exists.
	await mkdir(paths.tallyFolder, { recursive: true });

	return paths;
}
