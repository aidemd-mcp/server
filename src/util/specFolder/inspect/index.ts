import { readFile } from "node:fs/promises";
import listSubtree from "@/util/listSubtree/index.js";
import type { SubtreeEntry } from "@/util/listSubtree/index.js";
import read from "@/util/governedValue/read/index.js";
import readApproval from "@/util/governedValue/readApproval/index.js";
import type { Blocker, SpecFile, SpecFolder } from "../types/index.js";
import judgeEntries from "./judgeEntries/index.js";

/** The approval a spec records, with `none` told apart from an explicit `approved`. */
function judgeApproval(content: string): SpecFile["approval"] {
	const approval = readApproval({ content });
	if (approval !== "approved") return approval;
	const recorded = read({ content, kind: "intent-spec", field: "approval" });
	return recorded.status === "ok" && recorded.current.state === "not-set" ? "none" : approval;
}

/** Reads one spec's bytes and text; `null` when it cannot be read or is not valid UTF-8. */
async function readSpecFile(entry: SubtreeEntry): Promise<SpecFile | null> {
	const bytes = await readFile(entry.abs).catch(() => null);
	if (bytes === null) return null;
	const content = bytes.toString("utf8");
	if (!Buffer.from(content, "utf8").equals(bytes)) return null;
	return { rel: entry.rel, bytes, content, approval: judgeApproval(content) };
}

/**
 * Whether a folder holds only intent specs, at any depth: lists the whole subtree,
 * judges the entries by name and kind, then reads each spec's bytes. A spec that
 * cannot be read, or does not survive a UTF-8 round trip, is an `unreadable` blocker
 * and is left out of `specs`. Writes nothing and decides nothing: which approvals may
 * pass is the calling tool's rule.
 */
export default async function inspect({ dir }: { dir: string }): Promise<SpecFolder> {
	const entries = await listSubtree({ dir });
	const judged = judgeEntries({ entries });

	const blockers: Blocker[] = [...judged.blockers];
	const specs: SpecFile[] = [];
	for (const entry of judged.specs) {
		const spec = await readSpecFile(entry);
		if (spec === null) blockers.push({ path: entry.rel, why: "unreadable" });
		else specs.push(spec);
	}

	return { entries, specs, blockers, hasOwnSpec: judged.specs.some((entry) => !entry.rel.includes("/")) };
}
