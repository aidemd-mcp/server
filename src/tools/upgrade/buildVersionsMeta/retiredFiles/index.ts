import type { RetiredFileEntry } from "@/types/index.js";

/**
 * The hand-kept list of files AIDE once installed and has retired. A file
 * retired by a later release is appended here; the build collects every
 * released version of each from the release tags so aide_upgrade can tell an
 * unedited old file from one the user changed.
 *
 * The earlier-retired `aide/init.md` and root `aide.md` are deliberately not
 * listed: the removal was scoped to the 13 `/aide:*` command files.
 */
const RETIRED_FILES: readonly RetiredFileEntry[] = [
	"align",
	"brain",
	"build",
	"fix",
	"handoff",
	"plan",
	"qa",
	"refactor",
	"research",
	"spec",
	"synthesize",
	"update-playbook",
	"upgrade",
].map(
	(name): RetiredFileEntry => ({
		repoPath: `.claude/commands/aide/${name}.md`,
		hostDir: "commandDir",
		hostPath: `aide/${name}.md`,
	}),
);

export default RETIRED_FILES;
