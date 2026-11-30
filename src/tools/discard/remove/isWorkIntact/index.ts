import type { Identity, Work } from "../../types/index.js";
import isInPlace from "../isInPlace/index.js";

/**
 * Whether the work folder, and each of the named subfolders, is still the real folder this
 * call made: in place (`isInPlace`, a folder) under its recorded identity. A folder whose
 * identity is `null` is not known, so the answer is no. It reads and changes nothing, and is
 * asked immediately before a call that acts inside the work folder, inside the same run.
 */
export default async function isWorkIntact({
	work,
	folders,
}: {
	work: Work;
	folders: ("folder" | "held" | "copies")[];
}): Promise<boolean> {
	const places = { folder: work.folderAbs, held: work.heldAbs, copies: work.copiesAbs };
	const wanted: { abs: string; identity: Identity | null }[] = [
		{ abs: work.abs, identity: work.identities.abs },
		...folders.map((key) => ({ abs: places[key], identity: work.identities[key] })),
	];
	for (const { abs, identity } of wanted) {
		if (identity === null) return false;
		if (!(await isInPlace({ abs, kind: "folder", identity }))) return false;
	}
	return true;
}
