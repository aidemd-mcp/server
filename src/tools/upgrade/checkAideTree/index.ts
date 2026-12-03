import { join, posix } from "node:path";
import type { UpgradeFileResult } from "@/types/index.js";
import { readCanonicalDoc } from "@/service/install/initContent/index.js";
import compareFile from "../compareFile/index.js";

/**
 * Read-only drift check for the `aide-tree` launcher. The launcher is tracked in
 * versions.json as `bin/aide-tree` and installed by init's methodology category,
 * so upgrade compares and writes it with `methodology-docs`. Returns one result
 * named `.aide/bin/aide-tree.mjs`, with `canonicalContent` only when the host file
 * differs or is missing. The host folder is `bin` beside the doc hub, the same
 * `.aide/` root the orchestrator uses for versions.json.
 */
export default async function checkAideTree({
	projectRoot,
	docHubDir,
}: {
	projectRoot: string;
	docHubDir: string;
}): Promise<UpgradeFileResult> {
	const displayName = `${posix.dirname(docHubDir)}/bin/aide-tree.mjs`;
	const filePath = join(projectRoot, posix.dirname(docHubDir), "bin", "aide-tree.mjs");
	const canonical = readCanonicalDoc("bin/aide-tree");
	const status = await compareFile(filePath, canonical);
	return {
		name: displayName,
		filePath,
		status,
		category: "methodology-docs",
		...(status !== "matches" ? { canonicalContent: canonical } : {}),
	};
}
