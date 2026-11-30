import { lstat, stat } from "node:fs/promises";
import { basename, dirname, isAbsolute, relative, resolve, sep } from "node:path";
import judgeVolume from "@/util/judgeVolume/index.js";
import resolveInsideProject from "@/util/resolveInsideProject/index.js";
import SKIP_DIRS from "@/util/skipDirs/index.js";
import type { MoveRefusal, ResolvedDestination } from "../../types/index.js";
import isDeviceName from "./isDeviceName/index.js";

type Refused = { kind: "refused"; refusal: MoveRefusal };

const SKIP_NAMES: ReadonlySet<string> = new Set(SKIP_DIRS);

// The backslash is a legal name character off Windows only, so there `src\CON` is one segment that Windows cannot hold.
// eslint-disable-next-line no-control-regex -- control characters are exactly what a Windows name cannot hold
const CANNOT_HOLD = /[\u0000-\u001f<>:"|?*\\]/;

const LONGEST_NAME = 255;

/** Whether the path as given holds a NUL or a name longer than any file system takes: judged on the text alone, before any lookup. */
function isUnnameable({ to }: { to: string }): boolean {
	return to.includes("\u0000") || to.split(/[\\/]/).some((segment) => segment.length > LONGEST_NAME);
}

/** The destination's segments relative to the root as the caller gave it (normalized), or an empty list when it leaves the root: that case is judged by the real path later. */
function segmentsInside({ root, to }: { root: string; to: string }): string[] {
	const relativePath = relative(root, resolve(root, to));
	if (relativePath === "") return [];
	const leaves = relativePath === ".." || relativePath.startsWith(`..${sep}`) || isAbsolute(relativePath);
	if (leaves) return [];
	return relativePath.split(sep);
}

/** Judges the name as given: a hidden, build or AIDE folder on the way, or a name Windows cannot hold (forbidden characters, a trailing dot or space, a device name). */
function judgeName(segments: string[]): Refused | null {
	if (segments.some((segment) => segment.startsWith(".") || SKIP_NAMES.has(segment.toLowerCase()))) {
		return { kind: "refused", refusal: { kind: "destination-reserved" } };
	}
	if (segments.some((segment) => CANNOT_HOLD.test(segment) || /[. ]$/.test(segment) || isDeviceName(segment))) {
		return { kind: "refused", refusal: { kind: "destination-name" } };
	}
	return null;
}

/** Whether two real paths are one folder, by name or, on a case-insensitive disk that spells them differently, by identity. */
async function isSameFolder({ a, b }: { a: string; b: string }): Promise<boolean> {
	if (a === b) return true;
	const [first, second] = await Promise.all([stat(a, { bigint: true }), stat(b, { bigint: true })]);
	return first.ino !== 0n && first.ino === second.ino && first.dev === second.dev;
}

/** The deepest folder that exists on the way down to `abs`, and whether it really is a folder (a file on the way is not). */
async function findExistingAncestor({ abs }: { abs: string }): Promise<{ abs: string; isFolder: boolean }> {
	const entry = await lstat(abs).catch((error: NodeJS.ErrnoException) => {
		if (error.code === "ENOENT" || error.code === "ENOTDIR") return null;
		throw error;
	});
	if (entry === null) return findExistingAncestor({ abs: dirname(abs) });
	const isFolder = (await stat(abs)).isDirectory();
	return { abs, isFolder };
}

/** The rel paths of every folder from just below `ancestorRel` down to the parent of `destinationRel`, outermost first. */
function listNewFolders({ ancestorRel, destinationRel }: { ancestorRel: string; destinationRel: string }): string[] {
	const below = ancestorRel === "." ? destinationRel : destinationRel.slice(ancestorRel.length + 1);
	const names = below.split("/").slice(0, -1);
	const prefix = ancestorRel === "." ? "" : `${ancestorRel}/`;
	return names.map((_, index) => prefix + names.slice(0, index + 1).join("/"));
}

/** Where `to` lands when it is the folder `source` itself under another spelling: ok only for a pure letter-case rename in the same place. */
function judgeCaseOnly({
	root,
	to,
	source,
}: {
	root: string;
	to: string;
	source: { abs: string; rel: string };
}): ResolvedDestination | Refused {
	const asked = relative(root, resolve(root, to)).split(sep);
	const askedName = asked[asked.length - 1] ?? "";
	const sourceName = basename(source.rel);
	const sameParent = asked.slice(0, -1).join("/") === (dirname(source.rel) === "." ? "" : dirname(source.rel));
	if (!sameParent || askedName === sourceName || askedName.toLowerCase() !== sourceName.toLowerCase()) {
		return { kind: "refused", refusal: { kind: "destination-same" } };
	}
	const parentRel = dirname(source.rel);
	return {
		kind: "ok",
		abs: resolve(dirname(source.abs), askedName),
		rel: parentRel === "." ? askedName : `${parentRel}/${askedName}`,
		caseOnly: true,
		newFolders: [],
	};
}

/** Everything after the name checks: the lookups, any of which may throw. */
async function locate({
	root,
	to,
	source,
}: {
	root: string;
	to: string;
	source: { abs: string; rel: string };
}): Promise<ResolvedDestination | Refused> {
	const refusedName = judgeName(segmentsInside({ root, to }));
	if (refusedName) return refusedName;

	const located = await resolveInsideProject({ root, path: to }).catch((error: NodeJS.ErrnoException) => {
		if (error.code === "ENOTDIR") return null;
		throw error;
	});
	if (located === null) return { kind: "refused", refusal: { kind: "destination-under-file" } };
	if (located.kind === "outside") return { kind: "refused", refusal: { kind: "destination-outside" } };

	if (located.kind === "ok") {
		if (!(await isSameFolder({ a: located.abs, b: source.abs }))) {
			return { kind: "refused", refusal: { kind: "destination-exists" } };
		}
		return judgeCaseOnly({ root, to, source });
	}

	if (located.location === null) return { kind: "refused", refusal: { kind: "destination-outside" } };
	const { abs, rel, root: realRoot } = located.location;
	if (rel === source.rel || rel.startsWith(`${source.rel}/`)) {
		return { kind: "refused", refusal: { kind: "destination-inside" } };
	}
	const refusedPlace = judgeName(rel.split("/"));
	if (refusedPlace) return refusedPlace;
	const ancestor = await findExistingAncestor({ abs });
	if (!ancestor.isFolder) return { kind: "refused", refusal: { kind: "destination-under-file" } };

	const ancestorRel = relative(realRoot, ancestor.abs).split(sep).join("/") || ".";
	return { kind: "ok", abs, rel, caseOnly: false, newFolders: listNewFolders({ ancestorRel, destinationRel: rel }) };
}

/**
 * Says where a move's destination would land, or why it cannot. A NUL anywhere in
 * the path, or a name longer than 255 characters, is `destination-name`, judged on
 * the text alone before anything else. A destination
 * that names another drive, a device or a share is refused first, by its name
 * alone through `judgeVolume`, before any filesystem call, so nothing waits on
 * a missing drive or an unreachable share. The name as the caller gave it is
 * then judged (hidden, build or AIDE folders, names Windows
 * cannot hold, device names such as `CON` or `NUL` in any case and with any
 * extension), then the real place through `resolveInsideProject`, so a link
 * cannot carry the destination out of the project. A missing destination's real
 * path is judged by the same names, so a link into `.aide` or a build folder is
 * refused as well. An existing destination is
 * refused, except the source itself under a different letter case of its last
 * name, which is a case-only rename. A missing one is refused inside the source
 * or under a file, and otherwise reports the folders that must be created above
 * it. Any lookup that fails and is not answered above is `destination-unreadable`.
 * It never throws. Read-only.
 */
export default async function resolveDestination({
	root,
	to,
	source,
}: {
	root: string;
	to: string;
	source: { abs: string; rel: string };
}): Promise<ResolvedDestination | Refused> {
	if (isUnnameable({ to })) return { kind: "refused", refusal: { kind: "destination-name" } };
	if (judgeVolume({ root, path: to }) !== "same") return { kind: "refused", refusal: { kind: "destination-outside" } };

	try {
		return await locate({ root, to, source });
	} catch {
		return { kind: "refused", refusal: { kind: "destination-unreadable" } };
	}
}
