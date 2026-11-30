import { lstat } from "node:fs/promises";
import type { Identity } from "../../types/index.js";
import isInPlace from "../isInPlace/index.js";

/**
 * Takes the identity of the real folder or regular file at `abs`, for a removal to hold it
 * to later. The entry must be in place before the identity is read and the same entry in place
 * under it afterwards, so a swap between the two reads is not taken for the entry. Anything
 * else, an error included, answers `null`: not known, so nothing is ever done in or to it.
 */
export default async function identify({
	abs,
	kind,
}: {
	abs: string;
	kind: "file" | "folder";
}): Promise<Identity | null> {
	try {
		if (!(await isInPlace({ abs, kind }))) return null;
		const stats = await lstat(abs, { bigint: true });
		const identity = { dev: stats.dev, ino: stats.ino };
		return (await isInPlace({ abs, kind, identity })) ? identity : null;
	} catch {
		return null;
	}
}
