import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

/**
 * Idempotency marker that wraps the methodology block in the host's config
 * file. Framework plumbing — not AIDE doctrine — so it is allowed to live as
 * a literal here. Changing its bytes would break duplicate detection in every
 * host project that already has a methodology block installed, so it must
 * stay byte-stable across refactors.
 */
const METHODOLOGY_MARKER = "<!-- aide-methodology -->";

/**
 * Resolve the repo root relative to this module's own location. Anchoring to
 * import.meta.url (not process.cwd()) is load-bearing: the MCP server is
 * launched from the host project's directory, so cwd points there and would
 * never find the canonical files. src/ and dist/ are siblings under the repo
 * root at the same depth, so the same four-hop walk reaches the root whether
 * this file runs from src/tools/init/initContent/ or dist/tools/init/initContent/.
 * Canonical content lives under several subtrees of the repo root — `.aide/docs/`
 * for methodology, `.aide/reference/` for the tool and hook reference pages,
 * and `.claude/agents/` and `.claude/skills/` for agent and skill files —
 * so DOC_PATHS values carry the subtree prefix and we resolve from the root.
 * The changelog is the one exception: it is read from the repo root itself
 * (`CHANGELOG.md`), which the same four-hop walk reaches from `src/` and from
 * `dist/` because the published package keeps it at its root.
 */
const MODULE_DIR = dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = join(MODULE_DIR, "..", "..", "..", "..");

/**
 * Canonical-name → repo-relative-path registry. Consumers ask for content by
 * canonical name; the file layout under the repo root is this helper's
 * private concern and never crosses the interface. If the canonical layout
 * is reorganized, only this map changes.
 */
const DOC_PATHS = {
	"index": ".aide/docs/index.md",
	"aide-spec": ".aide/docs/aide-spec.md",
	"aide-template": ".aide/docs/aide-template.md",
	"progressive-disclosure": ".aide/docs/progressive-disclosure.md",
	"agent-readable-code": ".aide/docs/agent-readable-code.md",
	"automated-qa": ".aide/docs/automated-qa.md",
	"plan-aide": ".aide/docs/plan-aide.md",
	"todo-aide": ".aide/docs/todo-aide.md",
	"brief-aide": ".aide/docs/brief-aide.md",
	"session-aide": ".aide/docs/session-aide.md",
	"brain-aide": ".aide/docs/brain-aide.md",
	"agents/aide/aide-spec-writer": ".claude/agents/aide/aide-spec-writer.md",
	"agents/aide/aide-domain-expert": ".claude/agents/aide/aide-domain-expert.md",
	"agents/aide/aide-strategist": ".claude/agents/aide/aide-strategist.md",
	"agents/aide/aide-architect": ".claude/agents/aide/aide-architect.md",
	"agents/aide/aide-implementor": ".claude/agents/aide/aide-implementor.md",
	"agents/aide/aide-qa": ".claude/agents/aide/aide-qa.md",
	"agents/aide/aide-auditor": ".claude/agents/aide/aide-auditor.md",
	"agents/aide/aide-aligner": ".claude/agents/aide/aide-aligner.md",
	"agents/aide/aide-explorer": ".claude/agents/aide/aide-explorer.md",
	"agents/aide/aide-maintainer": ".claude/agents/aide/aide-maintainer.md",
	"agents/aide/aide-upgrader": ".claude/agents/aide/aide-upgrader.md",
	"agents/kanban/kanban-maintainer": ".claude/agents/kanban/kanban-maintainer.md",
	"cascading-alignment": ".aide/docs/cascading-alignment.md",
	"changelog": "CHANGELOG.md",
	"skills/study-playbook": ".claude/skills/study-playbook/SKILL.md",
	"skills/brain": ".claude/skills/brain/SKILL.md",
	"skills/aide": ".claude/skills/aide/SKILL.md",
	"skills/aide-orchestrator": ".claude/skills/aide-orchestrator/SKILL.md",
	"skills/aide-handoff": ".claude/skills/aide-handoff/SKILL.md",
	"skills/kanban": ".claude/skills/kanban/SKILL.md",
	"skills/aide-brain-author": ".claude/skills/aide-brain-author/SKILL.md",
	"skills/aide-observer": ".claude/skills/aide-observer/SKILL.md",
	"skills/aide-spec": ".claude/skills/aide-spec/SKILL.md",
	"skills/aide-research": ".claude/skills/aide-research/SKILL.md",
	"skills/aide-synthesize": ".claude/skills/aide-synthesize/SKILL.md",
	"skills/aide-plan": ".claude/skills/aide-plan/SKILL.md",
	"skills/aide-build": ".claude/skills/aide-build/SKILL.md",
	"skills/aide-qa": ".claude/skills/aide-qa/SKILL.md",
	"skills/aide-fix": ".claude/skills/aide-fix/SKILL.md",
	"skills/aide-align": ".claude/skills/aide-align/SKILL.md",
	"skills/aide-refactor": ".claude/skills/aide-refactor/SKILL.md",
	"skills/aide-upgrade": ".claude/skills/aide-upgrade/SKILL.md",
	"skills/aide-brain": ".claude/skills/aide-brain/SKILL.md",
	"skills/aide-update-playbook": ".claude/skills/aide-update-playbook/SKILL.md",
	"bin/aide-tree": ".aide/bin/aide-tree.mjs",
	"reference/tools/index": ".aide/reference/tools/index.md",
	"reference/tools/aide_info": ".aide/reference/tools/aide_info.md",
	"reference/tools/aide_discover": ".aide/reference/tools/aide_discover.md",
	"reference/tools/aide_read": ".aide/reference/tools/aide_read.md",
	"reference/tools/aide_inspect": ".aide/reference/tools/aide_inspect.md",
	"reference/tools/aide_validate": ".aide/reference/tools/aide_validate.md",
	"reference/tools/aide_scaffold": ".aide/reference/tools/aide_scaffold.md",
	"reference/tools/aide_frontmatter": ".aide/reference/tools/aide_frontmatter.md",
	"reference/tools/aide_cleanup": ".aide/reference/tools/aide_cleanup.md",
	"reference/tools/aide_move": ".aide/reference/tools/aide_move.md",
	"reference/tools/aide_discard": ".aide/reference/tools/aide_discard.md",
	"reference/tools/aide_brain": ".aide/reference/tools/aide_brain.md",
	"reference/tools/aide_init": ".aide/reference/tools/aide_init.md",
	"reference/tools/aide_upgrade": ".aide/reference/tools/aide_upgrade.md",
	"reference/tools/aide_observer_start": ".aide/reference/tools/aide_observer_start.md",
	"reference/tools/aide_observer_event": ".aide/reference/tools/aide_observer_event.md",
	"reference/tools/aide_observer_end_session": ".aide/reference/tools/aide_observer_end_session.md",
	"reference/hooks/index": ".aide/reference/hooks/index.md",
	"reference/hooks/SessionStart": ".aide/reference/hooks/SessionStart.md",
	"reference/hooks/UserPromptSubmit": ".aide/reference/hooks/UserPromptSubmit.md",
	"reference/hooks/PostToolUse": ".aide/reference/hooks/PostToolUse.md",
	"reference/hooks/Stop": ".aide/reference/hooks/Stop.md",
	"reference/hooks/SessionEnd": ".aide/reference/hooks/SessionEnd.md",
} as const;

export type CanonicalDocName = keyof typeof DOC_PATHS;

/**
 * An entry in the methodology-doc enumeration. Consumers iterate this list
 * to install the methodology subset into the host-side doc directory — the
 * `canonical` field is the lookup key into `readCanonicalDoc`, and the
 * `hostFilename` is the basename to write under the host doc directory.
 */
export interface MethodologyDocEntry {
	readonly canonical: CanonicalDocName;
	readonly hostFilename: string;
}

/**
 * The canonical list of methodology docs that ship into the host-side doc
 * directory. Ordering is the doc index reading order and therefore stable —
 * adding a new methodology doc appends to the end. Owning this list here
 * (alongside the name-to-path registry it depends on) is load-bearing: the
 * parent spec's single-reader invariant extends to enumeration, so downstream
 * consumers iterate this list rather than hardcoding the membership of
 * "the methodology" in their own source.
 */
const METHODOLOGY_DOCS: readonly MethodologyDocEntry[] = [
	{ canonical: "index", hostFilename: "index.md" },
	{ canonical: "aide-spec", hostFilename: "aide-spec.md" },
	{ canonical: "aide-template", hostFilename: "aide-template.md" },
	{ canonical: "progressive-disclosure", hostFilename: "progressive-disclosure.md" },
	{ canonical: "agent-readable-code", hostFilename: "agent-readable-code.md" },
	{ canonical: "automated-qa", hostFilename: "automated-qa.md" },
	{ canonical: "plan-aide", hostFilename: "plan-aide.md" },
	{ canonical: "todo-aide", hostFilename: "todo-aide.md" },
	{ canonical: "brief-aide", hostFilename: "brief-aide.md" },
	{ canonical: "session-aide", hostFilename: "session-aide.md" },
	{ canonical: "brain-aide", hostFilename: "brain-aide.md" },
	{ canonical: "cascading-alignment", hostFilename: "cascading-alignment.md" },
	{ canonical: "changelog", hostFilename: "changelog.md" },
];

/**
 * An entry in the agent-doc enumeration. Consumers iterate this list to
 * install the canonical agent files (the pipeline agents in phase order, then
 * the kanban board agent) into the host's agent directory.
 */
export interface AgentDocEntry {
	readonly canonical: CanonicalDocName;
	readonly hostFilename: string;
}

/**
 * An entry in the skill-doc enumeration. Consumers iterate this list to
 * install skill templates into the host's skill directory.
 */
export interface SkillDocEntry {
	readonly canonical: CanonicalDocName;
	readonly hostPath: string;
}

/**
 * An entry in the reference-page enumeration. Consumers iterate this list to
 * install the reference into the host's reference folder. `hostPath` carries
 * the set folder (`tools` or `hooks`), so the sets are never flattened.
 */
export interface ReferencePageEntry {
	readonly canonical: CanonicalDocName;
	readonly hostPath: string;
}

/**
 * The canonical list of agent files that ship into the host's agent
 * directory: the pipeline agents in phase order, then the kanban board agent.
 */
const AGENT_DOCS: readonly AgentDocEntry[] = [
	{ canonical: "agents/aide/aide-spec-writer", hostFilename: "aide/aide-spec-writer.md" },
	{ canonical: "agents/aide/aide-domain-expert", hostFilename: "aide/aide-domain-expert.md" },
	{ canonical: "agents/aide/aide-strategist", hostFilename: "aide/aide-strategist.md" },
	{ canonical: "agents/aide/aide-architect", hostFilename: "aide/aide-architect.md" },
	{ canonical: "agents/aide/aide-implementor", hostFilename: "aide/aide-implementor.md" },
	{ canonical: "agents/aide/aide-qa", hostFilename: "aide/aide-qa.md" },
	{ canonical: "agents/aide/aide-auditor", hostFilename: "aide/aide-auditor.md" },
	{ canonical: "agents/aide/aide-aligner", hostFilename: "aide/aide-aligner.md" },
	{ canonical: "agents/aide/aide-explorer", hostFilename: "aide/aide-explorer.md" },
	{ canonical: "agents/aide/aide-maintainer", hostFilename: "aide/aide-maintainer.md" },
	{ canonical: "agents/aide/aide-upgrader", hostFilename: "aide/aide-upgrader.md" },
	{ canonical: "agents/kanban/kanban-maintainer", hostFilename: "kanban/kanban-maintainer.md" },
];

/**
 * The canonical list of skill templates that ship into the host's skill
 * directory.
 */
const SKILL_DOCS: readonly SkillDocEntry[] = [
	{ canonical: "skills/study-playbook", hostPath: "study-playbook/SKILL.md" },
	{ canonical: "skills/brain", hostPath: "brain/SKILL.md" },
	{ canonical: "skills/aide", hostPath: "aide/SKILL.md" },
	{ canonical: "skills/aide-orchestrator", hostPath: "aide-orchestrator/SKILL.md" },
	{ canonical: "skills/aide-handoff", hostPath: "aide-handoff/SKILL.md" },
	{ canonical: "skills/kanban", hostPath: "kanban/SKILL.md" },
	{ canonical: "skills/aide-brain-author", hostPath: "aide-brain-author/SKILL.md" },
	{ canonical: "skills/aide-observer", hostPath: "aide-observer/SKILL.md" },
	{ canonical: "skills/aide-spec", hostPath: "aide-spec/SKILL.md" },
	{ canonical: "skills/aide-research", hostPath: "aide-research/SKILL.md" },
	{ canonical: "skills/aide-synthesize", hostPath: "aide-synthesize/SKILL.md" },
	{ canonical: "skills/aide-plan", hostPath: "aide-plan/SKILL.md" },
	{ canonical: "skills/aide-build", hostPath: "aide-build/SKILL.md" },
	{ canonical: "skills/aide-qa", hostPath: "aide-qa/SKILL.md" },
	{ canonical: "skills/aide-fix", hostPath: "aide-fix/SKILL.md" },
	{ canonical: "skills/aide-align", hostPath: "aide-align/SKILL.md" },
	{ canonical: "skills/aide-refactor", hostPath: "aide-refactor/SKILL.md" },
	{ canonical: "skills/aide-upgrade", hostPath: "aide-upgrade/SKILL.md" },
	{ canonical: "skills/aide-brain", hostPath: "aide-brain/SKILL.md" },
	{ canonical: "skills/aide-update-playbook", hostPath: "aide-update-playbook/SKILL.md" },
];

/**
 * The hand-kept roster of shipped reference pages, each set's table of
 * contents first. A new tool or hook event appends here, and the parity test
 * in `index.test.ts` fails until it does.
 */
const REFERENCE_PAGES: readonly ReferencePageEntry[] = [
	{ canonical: "reference/tools/index", hostPath: "tools/index.md" },
	{ canonical: "reference/tools/aide_info", hostPath: "tools/aide_info.md" },
	{ canonical: "reference/tools/aide_discover", hostPath: "tools/aide_discover.md" },
	{ canonical: "reference/tools/aide_read", hostPath: "tools/aide_read.md" },
	{ canonical: "reference/tools/aide_inspect", hostPath: "tools/aide_inspect.md" },
	{ canonical: "reference/tools/aide_validate", hostPath: "tools/aide_validate.md" },
	{ canonical: "reference/tools/aide_scaffold", hostPath: "tools/aide_scaffold.md" },
	{ canonical: "reference/tools/aide_frontmatter", hostPath: "tools/aide_frontmatter.md" },
	{ canonical: "reference/tools/aide_cleanup", hostPath: "tools/aide_cleanup.md" },
	{ canonical: "reference/tools/aide_move", hostPath: "tools/aide_move.md" },
	{ canonical: "reference/tools/aide_discard", hostPath: "tools/aide_discard.md" },
	{ canonical: "reference/tools/aide_brain", hostPath: "tools/aide_brain.md" },
	{ canonical: "reference/tools/aide_init", hostPath: "tools/aide_init.md" },
	{ canonical: "reference/tools/aide_upgrade", hostPath: "tools/aide_upgrade.md" },
	{ canonical: "reference/tools/aide_observer_start", hostPath: "tools/aide_observer_start.md" },
	{ canonical: "reference/tools/aide_observer_event", hostPath: "tools/aide_observer_event.md" },
	{ canonical: "reference/tools/aide_observer_end_session", hostPath: "tools/aide_observer_end_session.md" },
	{ canonical: "reference/hooks/index", hostPath: "hooks/index.md" },
	{ canonical: "reference/hooks/SessionStart", hostPath: "hooks/SessionStart.md" },
	{ canonical: "reference/hooks/UserPromptSubmit", hostPath: "hooks/UserPromptSubmit.md" },
	{ canonical: "reference/hooks/PostToolUse", hostPath: "hooks/PostToolUse.md" },
	{ canonical: "reference/hooks/Stop", hostPath: "hooks/Stop.md" },
	{ canonical: "reference/hooks/SessionEnd", hostPath: "hooks/SessionEnd.md" },
];

/** Per-process cache. Populated from disk reads in this process only — never
 * from build-time-embedded content. Keyed by canonical name. */
const cache = new Map<CanonicalDocName, string>();

/**
 * Read one canonical doc verbatim from disk by canonical name. The returned
 * string is byte-identical to the file on disk: no trimming, no normalization,
 * no frontmatter stripping, no link rewriting. Composition is the consumer's
 * concern and lives downstream. Throws a clear error naming the canonical
 * name and the resolved path on any read failure — there is no fallback to
 * an embedded default, because shipping invented content is exactly the
 * failure mode this helper exists to prevent.
 */
export function readCanonicalDoc(name: CanonicalDocName): string {
	const cached = cache.get(name);
	if (cached !== undefined) return cached;

	const filePath = join(REPO_ROOT, DOC_PATHS[name]);
	let bytes: string;
	try {
		bytes = readFileSync(filePath, "utf-8");
	} catch (cause) {
		throw new Error(
			`initContent: canonical doc "${name}" not readable at ${filePath}`,
			{ cause },
		);
	}
	cache.set(name, bytes);
	return bytes;
}

/** Return the idempotency marker used to detect existing methodology. */
export function getMethodologyMarker(): string {
	return METHODOLOGY_MARKER;
}

/**
 * Return the repo-relative path for a canonical doc name. Exposes the
 * private DOC_PATHS registry through a thin accessor so downstream
 * consumers (e.g. enumerateArtifacts) can resolve paths without
 * duplicating the registry.
 */
export function getCanonicalPath(name: CanonicalDocName): string {
	return DOC_PATHS[name];
}

/**
 * Return the canonical enumeration of methodology docs that belong in the
 * host-side doc directory. Consumers iterate the returned list rather than
 * maintaining their own local copy — hardcoding the membership of "the
 * methodology" anywhere else under the init subtree would be a second
 * source of truth for the same decision and would silently drift on the
 * next canonical-doc addition.
 */
export function listMethodologyDocs(): readonly MethodologyDocEntry[] {
	return METHODOLOGY_DOCS;
}

/**
 * Return the canonical enumeration of agent files (the pipeline agents in
 * phase order, then the kanban board agent) that belong in the host's agent
 * directory.
 */
export function listAgents(): readonly AgentDocEntry[] {
	return AGENT_DOCS;
}

/**
 * Return the canonical enumeration of skill templates that belong in the
 * host's skill directory.
 */
export function listSkills(): readonly SkillDocEntry[] {
	return SKILL_DOCS;
}

/**
 * Return the canonical enumeration of reference pages (tools and hooks);
 * consumers iterate the returned list rather than keeping their own roster.
 */
export function listReferencePages(): readonly ReferencePageEntry[] {
	return REFERENCE_PAGES;
}
