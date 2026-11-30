import { readdir } from "node:fs/promises";
import type { Dirent } from "node:fs";
import { join } from "node:path";
import describeError from "@/util/describeError/index.js";

/** One thing below the listed folder. `rel` is POSIX and relative to `dir`; `"."` only for an unreadable `dir`. */
export type SubtreeEntry =
	| { rel: string; abs: string; kind: "file" | "folder" | "link" | "other" }
	| { rel: string; abs: string; kind: "unreadable"; error: string };

type Listing = { ok: true; dirents: Dirent[] } | { ok: false; error: string };

/** Orders names by code point (the order of their UTF-8 bytes), so two listings of one state are equal. */
function compareNames(a: string, b: string): number {
	return Buffer.compare(Buffer.from(a, "utf8"), Buffer.from(b, "utf8"));
}

/** Reads one folder's entries in code point order, or the reason it cannot be read. */
async function listFolder(folder: string): Promise<Listing> {
	try {
		const dirents = await readdir(folder, { withFileTypes: true });
		return { ok: true, dirents: dirents.sort((a, b) => compareNames(a.name, b.name)) };
	} catch (error) {
		return { ok: false, error: describeError({ error }) };
	}
}

/**
 * Every entry below `dir`, depth first, a folder before its contents and siblings in code point
 * order. It skips nothing (hidden, `node_modules`, `dist` and `.git` entries are listed), never
 * follows a link, and never throws for an unreadable or missing `dir`: that returns the single
 * `"."` unreadable entry. It lists and judges nothing; what an entry means is the caller's rule.
 */
export default async function listSubtree({ dir }: { dir: string }): Promise<SubtreeEntry[]> {
	const entries: SubtreeEntry[] = [];

	async function walk(folder: string, relPrefix: string, listing: Listing): Promise<void> {
		if (!listing.ok) {
			entries.push({ rel: relPrefix === "" ? "." : relPrefix, abs: folder, kind: "unreadable", error: listing.error });
			return;
		}
		for (const dirent of listing.dirents) {
			const abs = join(folder, dirent.name);
			const rel = relPrefix === "" ? dirent.name : `${relPrefix}/${dirent.name}`;
			if (dirent.isSymbolicLink()) {
				entries.push({ rel, abs, kind: "link" });
				continue;
			}
			if (!dirent.isDirectory()) {
				entries.push({ rel, abs, kind: dirent.isFile() ? "file" : "other" });
				continue;
			}
			const childListing = await listFolder(abs);
			if (childListing.ok) entries.push({ rel, abs, kind: "folder" });
			await walk(abs, rel, childListing);
		}
	}

	await walk(dir, "", await listFolder(dir));
	return entries;
}
