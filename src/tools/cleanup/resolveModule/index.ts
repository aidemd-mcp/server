import { stat } from "node:fs/promises";
import resolveInsideProject from "@/util/resolveInsideProject/index.js";
import type { CleanupRefusal } from "@/types/index.js";

type ResolvedModule =
	| { kind: "ok"; dir: string; module: string }
	| { kind: "refused"; module: string; refusal: CleanupRefusal };

/**
 * Turns the caller's module path into a real directory strictly inside, or
 * equal to, the project root, or returns a typed refusal. The realpath and
 * containment judgement belongs to `resolveInsideProject`, so a symlink or
 * junction cannot smuggle the target out of the root. Containment is decided
 * before `stat`, so nothing outside the root is ever inspected beyond
 * `realpath`. A missing or outside target is refused under the caller's own
 * path. Never lists a directory.
 */
export default async function resolveModule(root: string, path: string): Promise<ResolvedModule> {
	const resolved = await resolveInsideProject({ root, path });

	if (resolved.kind === "missing") {
		return { kind: "refused", module: path, refusal: { kind: "missing" } };
	}
	if (resolved.kind === "outside") {
		return { kind: "refused", module: path, refusal: { kind: "outside-root" } };
	}

	const stats = await stat(resolved.abs);
	if (!stats.isDirectory()) {
		return { kind: "refused", module: resolved.rel, refusal: { kind: "not-a-directory" } };
	}

	return { kind: "ok", dir: resolved.abs, module: resolved.rel };
}
