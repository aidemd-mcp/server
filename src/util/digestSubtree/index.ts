import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import type { SubtreeEntry } from "@/util/listSubtree/index.js";

/**
 * Fingerprints a subtree so a later step can tell whether it is still the state that
 * was judged: the SHA-256 hex of `subject` and, per entry in order, its `rel`, its
 * kind and, for a file, the SHA-256 of its bytes. Two states share a digest only when
 * the same entries hold the same bytes. A file that cannot be read throws.
 */
export default async function digestSubtree({
	subject,
	entries,
}: {
	subject: string[];
	entries: SubtreeEntry[];
}): Promise<string> {
	const digest = createHash("sha256");
	digest.update(`${JSON.stringify(subject)}\n`);

	for (const entry of entries) {
		const fileHash =
			entry.kind === "file" ? createHash("sha256").update(await readFile(entry.abs)).digest("hex") : null;
		digest.update(`${JSON.stringify([entry.rel, entry.kind, fileHash])}\n`);
	}

	return digest.digest("hex");
}
