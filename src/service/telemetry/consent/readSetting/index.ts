import { readFile } from "node:fs/promises";
import resolveTelemetry from "@/util/runtimePaths/resolveTelemetry/index.js";
import parseSetting from "@/service/telemetry/consent/shared/parseSetting/index.js";
import type { TelemetrySetting } from "@/service/telemetry/types/index.js";

/**
 * Reads the per-user telemetry setting. A missing file, any read error, text
 * that does not parse and an unknown version all return the defaults (notice
 * not shown), so a deleted or unreadable setting leaves the machine as if it
 * had never been asked. Never writes or creates anything.
 */
export default async function readSetting(): Promise<TelemetrySetting> {
	const { settingFile } = resolveTelemetry();

	let text: string;
	try {
		text = await readFile(settingFile, "utf8");
	} catch {
		return parseSetting(null);
	}

	return parseSetting(text);
}
