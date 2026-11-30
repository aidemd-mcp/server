import { win32 } from "node:path";

/** `\\?\` or `\\.\`: the verbatim and device spellings, which name any drive or device regardless of the project's own. */
const DEVICE_PREFIX = /^\\\\[?.]\\/;

/** A drive letter followed by a separator or the end, as in `Q:\x` or `Q:`. */
const DRIVE_LETTER = /^[A-Za-z]:(\\|$)/;

/**
 * Says, by name alone, whether a path stays on the project root's volume:
 * `same` (the root's own drive or share), `drive` (another drive letter, or a
 * verbatim or device spelling of any drive letter, which the system can still
 * be asked about), or `remote` (a share, a device or anything else that
 * resolving would have to reach over the network or a driver to answer).
 * Purely lexical and never touches the filesystem, so it is safe to ask before
 * anything is stat-ed, listed or resolved. Anything but Windows has one volume.
 */
export default function judgeVolume({
	root,
	path,
	platform = process.platform,
}: {
	root: string;
	path: string;
	platform?: NodeJS.Platform;
}): "same" | "drive" | "remote" {
	if (platform !== "win32") return "same";

	const resolvedRoot = win32.resolve(root);
	const resolvedPath = win32.resolve(resolvedRoot, path);
	const rootVolume = win32.parse(resolvedRoot).root.toLowerCase();
	const pathVolume = win32.parse(resolvedPath).root.toLowerCase();
	if (rootVolume === pathVolume) return "same";

	if (DEVICE_PREFIX.test(resolvedPath)) {
		const afterPrefix = resolvedPath.slice(4);
		return DRIVE_LETTER.test(afterPrefix) ? "drive" : "remote";
	}
	return DRIVE_LETTER.test(resolvedPath) ? "drive" : "remote";
}
