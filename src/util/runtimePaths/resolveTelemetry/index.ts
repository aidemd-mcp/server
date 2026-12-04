import type { TelemetryPaths } from "../types/index.js";
import pickPathModule from "../shared/pickPathModule/index.js";
import resolveAppDataRoot from "../shared/resolveAppDataRoot/index.js";
import { TALLY_FOLDER, TELEMETRY_FOLDER, TELEMETRY_SETTING_FILE } from "../shared/runtimeNames/index.js";

/**
 * Resolve the per-user telemetry locations: the setting file beside
 * `observer.json` and the tally folder under the app-data root. Takes no
 * project, so no caller can resolve telemetry "per project". Pure: never
 * touches the filesystem.
 */
export default function resolveTelemetry(): TelemetryPaths {
	const pathModule = pickPathModule();
	const root = resolveAppDataRoot();

	return {
		settingFile: pathModule.join(root, TELEMETRY_SETTING_FILE),
		tallyFolder: pathModule.join(root, TELEMETRY_FOLDER, TALLY_FOLDER),
	};
}
