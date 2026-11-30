import findKeyLine from "@/util/frontmatterBlock/findKeyLine/index.js";
import locate from "@/util/frontmatterBlock/locate/index.js";
import locateReplace from "@/util/frontmatterBlock/locateReplace/index.js";
import parseFrontmatter from "@/util/parseFrontmatter/index.js";
import rewriteFieldLine from "@/util/governedValue/rewriteFieldLine/index.js";

type Outcome =
	| { kind: "ok"; content: string; scope: { from: string; to: string } | null; kept: string | null }
	| { kind: "refused"; detail: string };

/** A scope as it is compared: backslashes read as slashes, surrounding space, a leading `./` and trailing slashes dropped. */
function normalize(scope: string): string {
	return scope.replace(/\\/g, "/").trim().replace(/^\.\//, "").replace(/\/+$/, "");
}

/** The scope in its new place when it is the moved folder or lies under it, else null. Letter case counts. */
function moveScope({ scope, from, to }: { scope: string; from: string; to: string }): string | null {
	const normalized = normalize(scope);
	if (normalized === from) return to;
	if (normalized.startsWith(`${from}/`)) return `${to}${normalized.slice(from.length)}`;
	return null;
}

/** The scope as it is read back from content, or undefined when none parses. */
function readScope(content: string): string | undefined {
	return parseFrontmatter(content).frontmatter?.scope;
}

/** Writes the new scope on its own line, plain when that reads back as exactly the scope and double-quoted otherwise; null when neither does. */
function writeScope({ content, scope, to }: { content: string; scope: { start: number; end: number }; to: string }): string | null {
	const edit = { kind: "replace", start: scope.start, end: scope.end } as const;
	for (const value of [to, JSON.stringify(to)]) {
		const written = rewriteFieldLine({ content, edit, key: "scope", value });
		if (readScope(written) === to) return written;
	}
	return null;
}

/**
 * Moves an intent spec's `scope` to the new path when it is the old folder or lies
 * under it (`src/old` and `src/old/**` become `src/new` and `src/new/**`); any other
 * scope is reported as kept and not touched, and a spec with no scope has nothing to
 * correct. Pure on text: the one `scope` line is replaced through `frontmatterBlock`
 * and `rewriteFieldLine`, so every other byte stays. Refuses a frontmatter that does
 * not parse, a scope that needs correcting but does not sit on one line of its own,
 * and a write that does not read back as exactly the new scope.
 */
export default function correctScope({ content, from, to }: { content: string; from: string; to: string }): Outcome {
	const parsed = parseFrontmatter(content);
	if (parsed.parseError !== undefined) {
		return { kind: "refused", detail: `the frontmatter cannot be read: ${parsed.parseError}` };
	}
	const held = parsed.frontmatter?.scope;
	if (held === undefined) return { kind: "ok", content, scope: null, kept: null };

	const moved = moveScope({ scope: held, from, to });
	if (moved === null) return { kind: "ok", content, scope: null, kept: held };

	const block = locate(content);
	const index = block === null ? -1 : findKeyLine({ lines: block.lines, key: "scope" });
	const site = block === null ? null : locateReplace({ lines: block.lines, index, key: "scope" });
	if (block === null || index === -1 || site === null || site.kind !== "replace") {
		return { kind: "refused", detail: `the scope "${held.trim()}" names the moved folder but does not sit on one line of its own` };
	}

	const written = writeScope({ content, scope: site, to: moved });
	if (written === null) return { kind: "refused", detail: `the scope cannot be written as ${moved}` };
	return { kind: "ok", content: written, scope: { from: held.trim(), to: moved }, kept: null };
}
