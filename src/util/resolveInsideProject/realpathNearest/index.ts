import { lstat, realpath } from "node:fs/promises";
import { basename, dirname, join } from "node:path";

/**
 * Gives the real place a path would have: the real path of its deepest existing
 * ancestor followed by the part that does not exist yet. Returns `null` when an
 * existing segment on the way is a link whose target is missing, because the
 * path then has no real place. Only ENOENT means "not there"; any other error
 * propagates.
 */
export default async function realpathNearest({ path }: { path: string }): Promise<string | null> {
	const real = await realpath(path).catch((error: NodeJS.ErrnoException) => {
		if (error.code === "ENOENT") return null;
		throw error;
	});
	if (real !== null) return real;

	// realpath fails on a dangling link as well as on an absent entry; lstat tells them apart.
	const entry = await lstat(path).catch((error: NodeJS.ErrnoException) => {
		if (error.code === "ENOENT") return null;
		throw error;
	});
	if (entry !== null) return null;

	const parent = dirname(path);
	if (parent === path) throw new Error(`no existing ancestor for ${path}`);

	const nearestParent = await realpathNearest({ path: parent });
	if (nearestParent === null) return null;
	return join(nearestParent, basename(path));
}
