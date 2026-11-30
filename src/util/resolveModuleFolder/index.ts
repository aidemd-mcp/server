import { lstat, stat } from "node:fs/promises";
import { parse, resolve } from "node:path";
import judgeVolume from "@/util/judgeVolume/index.js";
import resolveInsideProject from "@/util/resolveInsideProject/index.js";
import SKIP_DIRS from "@/util/skipDirs/index.js";

/** What a path names. The `ok` fields are as in `ProjectPath`; every other kind is a fact, and what it means to a call is the tool's rule. */
export type ModuleFolder =
	| { kind: "ok"; root: string; abs: string; rel: string }
	| {
			kind:
				| "outside"
				| "missing"
				| "unreadable"
				| "not-a-folder"
				| "link"
				| "project-root"
				| "aide-folder"
				| "hidden-or-build";
	  };

const SKIP_NAMES: ReadonlySet<string> = new Set(SKIP_DIRS);

/** Whether the path as given is itself a symlink or junction; a missing path is not. */
async function isLink(path: string): Promise<boolean> {
	const stats = await lstat(path).catch((error: NodeJS.ErrnoException) => {
		if (error.code === "ENOENT" || error.code === "ENOTDIR") return null;
		throw error;
	});
	return stats?.isSymbolicLink() ?? false;
}

/** Whether the spelling alone shows the path cannot be looked up: a NUL, or on Windows a colon in a segment below the volume root (a stream name). */
function isUnlookable({ root, path }: { root: string; path: string }): boolean {
	if (path.includes("\0")) return true;
	if (process.platform !== "win32") return false;
	const absolute = resolve(root, path);
	return absolute.slice(parse(absolute).root.length).includes(":");
}

/** Answers for a lookup that failed: nothing there (ENOENT, or ENOTDIR beneath a file) is `missing`; any other error means the place could not be looked up. */
function answerFailure(error: unknown): ModuleFolder {
	const code = (error as NodeJS.ErrnoException | undefined)?.code;
	return code === "ENOENT" || code === "ENOTDIR" ? { kind: "missing" } : { kind: "unreadable" };
}

/** The lookups behind `resolveModuleFolder`, in their fixed order; any filesystem error propagates to the caller. */
async function judgeFolder({ root, path }: { root: string; path: string }): Promise<ModuleFolder> {
	if (await isLink(resolve(root, path))) return { kind: "link" };

	const located = await resolveInsideProject({ root, path });
	if (located.kind === "outside") return { kind: "outside" };
	if (located.kind === "missing") return { kind: "missing" };

	const stats = await stat(located.abs);
	if (!stats.isDirectory()) return { kind: "not-a-folder" };
	if (located.rel === ".") return { kind: "project-root" };

	const segments = located.rel.split("/");
	if (segments[0]?.toLowerCase() === ".aide") return { kind: "aide-folder" };
	if (segments.some((segment) => segment.startsWith(".") || SKIP_NAMES.has(segment.toLowerCase()))) {
		return { kind: "hidden-or-build" };
	}
	return { kind: "ok", root: located.root, abs: located.abs, rel: located.rel };
}

/**
 * Says what folder a path names, in a fixed order: off the project's volume
 * (another drive, a share or a device, judged by name before any filesystem
 * call), a spelling that cannot be looked up, a link as given, outside the
 * project, missing, not a folder, the project root, the `.aide` folder, then a
 * hidden or build folder at any depth (any letter case); otherwise `ok` with the real
 * root-relative place. It answers with a kind and decides nothing: which kinds refuse
 * a call is the calling tool's rule. A path that cannot be looked up is `unreadable`:
 * named so by its spelling (a NUL, a Windows stream name), or because the system failed
 * with anything but "not there". Beneath a file there is nothing, so that is `missing`.
 * It never throws.
 */
export default async function resolveModuleFolder({
	root,
	path,
}: {
	root: string;
	path: string;
}): Promise<ModuleFolder> {
	if (judgeVolume({ root, path }) !== "same") return { kind: "outside" };
	if (isUnlookable({ root, path })) return { kind: "unreadable" };
	return judgeFolder({ root, path }).catch(answerFailure);
}
