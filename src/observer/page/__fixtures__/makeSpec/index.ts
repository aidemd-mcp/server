import type { SpecApproval, TreeFileEntry } from "@/types/index.js";

/** A tree file entry for a module's intent spec. */
export default function makeSpec({
	folder,
	file,
	alignment = "aligned",
	approval = "approved",
}: {
	folder: string;
	file: string;
	alignment?: "aligned" | "unreviewed" | "misaligned" | "unset";
	approval?: SpecApproval;
}): TreeFileEntry {
	return { kind: "intent", file, folder, approval, read: { state: "present", alignment, description: "d", progress: { done: 0, total: 0, open: 0 } } };
}
