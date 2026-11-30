import { readFile } from "node:fs/promises";

/** What reading one candidate spec path found: nothing there, its text, or a file that exists but failed. */
export type SpecFileRead = { kind: "absent" } | { kind: "read"; content: string } | { kind: "failed" };

/** Error codes that mean the path holds no spec file: it is missing, is a folder, or sits under a file. */
const ABSENT_CODES = new Set(["ENOENT", "EISDIR", "ENOTDIR"]);

/**
 * Reads one candidate spec path and tells absent from broken. A missing path or a
 * folder is not a spec (`absent`); any other failure means a spec is there and
 * could not be read (`failed`). Shared by `readFolderSpec` and `listAncestorSpecs`
 * so both apply one rule.
 */
export default async function readSpecFile(path: string): Promise<SpecFileRead> {
	try {
		return { kind: "read", content: await readFile(path, "utf-8") };
	} catch (error) {
		const code = (error as NodeJS.ErrnoException).code;
		if (code !== undefined && ABSENT_CODES.has(code)) return { kind: "absent" };
		return { kind: "failed" };
	}
}
