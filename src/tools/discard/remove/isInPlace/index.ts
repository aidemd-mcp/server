import { lstat, realpath } from "node:fs/promises";
import type { Identity } from "../../types/index.js";

/**
 * Whether `abs` is, right now, exactly the real folder or regular file a removal expects:
 * `lstat` says a folder or a file and never a link, `realpath` gives back `abs` itself so
 * no part of the path is a link, and, when `identity` is given, it is the same `dev` and
 * `ino`. Any error is a no. It reads and changes nothing.
 */
export default async function isInPlace({
	abs,
	kind,
	identity,
}: {
	abs: string;
	kind: "file" | "folder";
	identity?: Identity;
}): Promise<boolean> {
	try {
		const stats = await lstat(abs, { bigint: true });
		if (!(kind === "folder" ? stats.isDirectory() : stats.isFile())) return false;
		if ((await realpath(abs)) !== abs) return false;
		if (identity === undefined) return true;
		return stats.dev === identity.dev && stats.ino === identity.ino;
	} catch {
		return false;
	}
}
