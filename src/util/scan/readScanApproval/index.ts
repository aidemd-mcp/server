import locate from "@/util/frontmatterBlock/locate/index.js";
import readApproval from "@/util/governedValue/readApproval/index.js";
import type { AideFileKind, SpecApproval } from "@/util/governedValue/types/index.js";

/** Matches one column-0 `approval:` line that ends in a newline, so a line the shallow cut broke off never matches. */
const COMPLETE_APPROVAL_LINE = /^approval:[^\r\n]*\r?\n/gm;

/** Matches a head that holds nothing but whitespace, or whitespace and one or two opening dashes: it cannot yet show whether a block opens. */
const UNDECIDED_HEAD = /^\s*-{0,2}$/;

/**
 * An intent spec's approval for the map. `cut` means only that `content` is a head
 * and the file goes on past it; a file read whole is never cut, however damaged.
 * Content that is not cut, a head whose frontmatter block closed inside it (the
 * deep scan sees the same block), and a head that plainly opens no block are judged
 * as they stand. A head too short to show whether a block opens is `undefined` (not
 * known). A head the cut left inside an open block is judged on its complete
 * column-0 `approval:` lines alone, as if they were the whole block; with none, the
 * answer is `undefined`. Any other kind carries no approval.
 */
export default function readScanApproval({ content, kind, cut }: { content: string; kind: AideFileKind; cut: boolean }): SpecApproval | undefined {
	if (kind !== "intent-spec") return undefined;
	if (!cut) return readApproval({ content });
	if (locate(content) !== null) return readApproval({ content });

	if (UNDECIDED_HEAD.test(content)) return undefined;
	if (!content.trimStart().startsWith("---")) return readApproval({ content });

	const lines = content.match(COMPLETE_APPROVAL_LINE);
	if (lines === null) return undefined;
	return readApproval({ content: `---\n${lines.join("")}---\n` });
}
