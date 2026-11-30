import { realpath } from "node:fs/promises";
import { isAbsolute, relative, resolve, sep } from "node:path";
import judgeVolume from "@/util/judgeVolume/index.js";
import realpathNearest from "./realpathNearest/index.js";

export type ProjectPath =
	| { kind: "ok"; root: string; abs: string; rel: string }
	| { kind: "missing"; location: { root: string; abs: string; rel: string } | null }
	| { kind: "outside" };

/** The POSIX path of `abs` relative to `root`, `"."` for the root itself, or `null` when `abs` lies outside it. */
function relativeInside({ root, abs }: { root: string; abs: string }): string | null {
	// On Windows, `relative` returns an absolute path when the target is on another drive.
	const relativePath = relative(root, abs);
	const isOutside = relativePath === ".." || relativePath.startsWith(`..${sep}`) || isAbsolute(relativePath);
	if (isOutside) return null;
	return relativePath.split(sep).join("/") || ".";
}

/**
 * Judges where a caller's path lies relative to the project root, without
 * deciding whether a file or a folder is wanted. Both the root and the target
 * pass through `realpath`, so a symlink or junction cannot carry the target out
 * of the root. A target that does not exist is `missing`, and carries the real
 * root-relative place it would have (`null` when that is outside the project or
 * unknowable); any other filesystem error propagates. Never stats or lists the
 * target.
 *
 * The path's volume is judged by name first (`judgeVolume`). A share or device
 * (`remote`) is `outside` before any filesystem call, since asking the system
 * about it can block or fail in ways that say nothing about the project. On
 * another drive the system is still asked, and a failure to resolve it (no
 * such drive, no existing ancestor, any error but ENOENT) is `outside` too.
 * On the root's own volume every error other than ENOENT propagates.
 */
export default async function resolveInsideProject({
	root,
	path,
}: {
	root: string;
	path: string;
}): Promise<ProjectPath> {
	const volume = judgeVolume({ root, path });
	if (volume === "remote") return { kind: "outside" };

	// Relative paths join the root; absolute paths are taken as-is.
	const target = resolve(root, path);

	const realRoot = await realpath(root);
	const realTarget = await realpath(target).catch((error: NodeJS.ErrnoException) => {
		if (error.code === "ENOENT") return null;
		if (volume === "drive") return undefined;
		throw error;
	});
	if (realTarget === undefined) return { kind: "outside" };

	if (realTarget === null) {
		const nearest = await realpathNearest({ path: target }).catch((error: unknown) => {
			if (volume === "drive") return undefined;
			throw error;
		});
		if (nearest === undefined) return { kind: "outside" };
		if (nearest === null) return { kind: "missing", location: null };
		const rel = relativeInside({ root: realRoot, abs: nearest });
		if (rel === null) return { kind: "missing", location: null };
		return { kind: "missing", location: { root: realRoot, abs: nearest, rel } };
	}

	const rel = relativeInside({ root: realRoot, abs: realTarget });
	if (rel === null) return { kind: "outside" };
	return { kind: "ok", root: realRoot, abs: realTarget, rel };
}
