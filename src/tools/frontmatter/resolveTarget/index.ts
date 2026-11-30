import { stat } from "node:fs/promises";
import resolveInsideProject from "@/util/resolveInsideProject/index.js";
import type { FrontmatterRefusal } from "../types/index.js";

type ResolvedTarget =
	| { kind: "ok"; root: string; abs: string; rel: string }
	| {
			kind: "refused";
			refusal: Extract<FrontmatterRefusal, { kind: "outside-root" | "missing" | "not-a-file" }>;
	  };

/**
 * Turns the caller's path into a real regular file strictly inside the project
 * root, or returns a typed refusal. Containment is judged by
 * `resolveInsideProject` (symlinks and junctions cannot carry the target out of
 * the root, and nothing outside the root is inspected); a target that is not
 * there is `missing` whatever its location. Only an in-root target is statted.
 * `rel` is POSIX and relative to the root; `root` is the real root, for callers
 * that need to look at other specs in the project.
 */
export default async function resolveTarget({
	root,
	path,
}: {
	root: string;
	path: string;
}): Promise<ResolvedTarget> {
	const resolved = await resolveInsideProject({ root, path });
	if (resolved.kind === "outside") return { kind: "refused", refusal: { kind: "outside-root" } };
	if (resolved.kind === "missing") return { kind: "refused", refusal: { kind: "missing" } };

	const stats = await stat(resolved.abs);
	if (!stats.isFile()) return { kind: "refused", refusal: { kind: "not-a-file" } };

	return { kind: "ok", root: resolved.root, abs: resolved.abs, rel: resolved.rel };
}
