const KNOWN_EQUIVALENTS = new Set([
	".claude/settings.local.json",
	"/.claude/settings.local.json",
	"**/.claude/settings.local.json",
	".claude/",
	"/.claude/",
]);

/**
 * Tells whether a project's root `.gitignore` already keeps
 * `.claude/settings.local.json` out of git. The project's own `.gitignore` is
 * the only ignore source that travels with the repo: global excludes and
 * `.git/info/exclude` are per-machine, so a fresh clone would not have them.
 *
 * Walks the lines top to bottom: a known equivalent line covers the file, and
 * any later negation (`!...`, whatever its pattern) is treated as re-including
 * it, because patterns are not evaluated. Blank lines and comments are skipped.
 * Null text (no file) is not covered. Pure; never throws.
 */
export default function isCovered(input: { text: string | null }): boolean {
	const { text } = input;
	if (text === null) return false;
	let covered = false;
	for (const raw of text.split(/\r?\n/)) {
		const line = raw.trim();
		if (line === "" || line.startsWith("#")) continue;
		if (KNOWN_EQUIVALENTS.has(line)) covered = true;
		else if (line.startsWith("!")) covered = false;
	}
	return covered;
}
