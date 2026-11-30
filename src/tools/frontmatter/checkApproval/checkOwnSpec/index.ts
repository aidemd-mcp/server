import { dirname, relative } from "node:path";
import readFolderSpec from "@/util/readFolderSpec/index.js";
import readApproval from "@/util/governedValue/readApproval/index.js";
import type { FrontmatterRefusal } from "../../types/index.js";

/**
 * Judges whether a plan or brief may be approved: only after the intent spec
 * of its own folder is approved. A folder without a spec is refused as
 * `missing`; a proposed or unreadable spec is refused with its own state; a
 * spec that records no approval reads as approved. Ancestors are not
 * consulted. `spec` is the spec's POSIX path relative to the project root.
 * Returns null when approval may proceed.
 */
export default async function checkOwnSpec({
	root,
	abs,
	kind,
}: {
	root: string;
	abs: string;
	kind: "plan" | "brief";
}): Promise<FrontmatterRefusal | null> {
	const own = await readFolderSpec({ folder: dirname(abs) });
	if (!own) return { kind: "own-spec-not-approved", fileKind: kind, spec: null, approval: "missing" };

	const approval = readApproval({ content: own.content });
	if (approval === "approved") return null;

	const spec = relative(root, own.path).replace(/\\/g, "/");
	return { kind: "own-spec-not-approved", fileKind: kind, spec, approval };
}
