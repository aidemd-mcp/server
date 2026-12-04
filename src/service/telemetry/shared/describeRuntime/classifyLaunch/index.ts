import { posix, win32 } from "node:path";
import type { LaunchKind } from "@/service/telemetry/types/index.js";

type ClassifyLaunchInput = {
	entryPath: string;
	entryRealPath: string;
	platform: string;
	hasPackageJson: (folder: string) => boolean;
};

const SEPARATORS = /[\\/]/;

/**
 * Tells how AIDEMD was launched from the entry script as launched and its real
 * path. `npx` when any path segment of either is `_npx`. Otherwise the nearest
 * ancestor folder of the real path named `node_modules` decides (compared
 * case-insensitively on win32): none means `other` (a source checkout); when the
 * folder that contains it has a `package.json` it is a project-local install
 * and reads `other`; otherwise `global`. Every global layout (npm, nvm,
 * nvm-windows, Volta, Homebrew, `%APPDATA%\npm`) has no `package.json` above its
 * `node_modules`. Pure: the one machine read is the injected `hasPackageJson`.
 */
export default function classifyLaunch({ entryPath, entryRealPath, platform, hasPackageJson }: ClassifyLaunchInput): LaunchKind {
	if ([entryPath, entryRealPath].some((path) => path.split(SEPARATORS).includes("_npx"))) return "npx";

	const isWindows = platform === "win32";
	const pathApi = isWindows ? win32 : posix;
	const segments = entryRealPath.split(SEPARATORS);
	const isNodeModules = (segment: string): boolean => (isWindows ? segment.toLowerCase() : segment) === "node_modules";

	const fromEnd = [...segments].reverse().findIndex(isNodeModules);
	if (fromEnd === -1) return "other";
	const index = segments.length - 1 - fromEnd;

	const nodeModulesPath = segments.slice(0, index + 1).join(pathApi.sep);
	const containingFolder = pathApi.dirname(nodeModulesPath);

	return hasPackageJson(containingFolder) ? "other" : "global";
}
