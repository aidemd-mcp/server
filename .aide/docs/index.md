# AIDE Methodology Doc Hub

- [aide-spec.md](./aide-spec.md)
- [aide-template.md](./aide-template.md)
- [plan-aide.md](./plan-aide.md)
- [todo-aide.md](./todo-aide.md)
- [brief-aide.md](./brief-aide.md) — per-module architect's pre-read (deleted post-QA)
- [session-aide.md](./session-aide.md) — root-level session record — what was done, decisions, what comes next — linked to the kanban board (replaces legacy `handoff.aide`)
- [brain-aide.md](./brain-aide.md)
- [progressive-disclosure.md](./progressive-disclosure.md)
- [agent-readable-code.md](./agent-readable-code.md)
- [automated-qa.md](./automated-qa.md)
- [cascading-alignment.md](./cascading-alignment.md)
- [changelog.md](./changelog.md) — what changed in each release; its `[migration]` entries tell `aide-upgrader` which project files are on an older format

## Pipeline Agents

AIDE ships the canonical pipeline agents that `aide_init` installs to `.claude/agents/aide/`. Most map to pipeline phases; the explorer is a read-only investigator:

| Agent | Model | Phase(s) | Brain Access |
|---|---|---|---|
| `aide-spec-writer` | opus | spec (`.aide` frontmatter); also writes `session.aide` CREATE/UPDATE on orchestrator demand | none |
| `aide-domain-expert` | sonnet | research | write |
| `aide-strategist` | opus | synthesize | read |
| `aide-architect` | opus | structure (proposes the project folder tree on disk, as folders holding short proposed specs), plan | read (playbook + brain) |
| `aide-implementor` | sonnet | build, fix | read (playbook) |
| `aide-qa` | sonnet | qa | none |
| `aide-aligner` | opus | align | none |
| `aide-auditor` | opus | refactor | read (playbook + brain) |
| `aide-explorer` | sonnet | investigation (read-only) | read |
| `aide-maintainer` | sonnet | post-QA cleanup (records each file's closing status through `aide_frontmatter`, then removes per-module ephemerals through `aide_cleanup`) | read (brain — verifies retro promotion) |
| `aide-upgrader` | sonnet | end of every `aide-upgrade` (brings the project's own files to the current format from the changelog's `[migration]` entries; applies only user-approved changes) | read; write only to carry out a brain-side migration the user approved |

The orchestrator (`/aide`) delegates to these agents by name. Each agent gets fresh context per phase — handoff is via files (`.aide`, `plan.aide`, `todo.aide`), not conversation. The explorer is the exception: it is a non-pipeline agent used for bug tracing, codebase questions, and intent-tree navigation — it never writes files. The upgrader is the other non-phase agent: `aide-upgrade` runs it last, every time, in REPORT mode to find project files on an older format, then in APPLY mode for the changes the user approved; it never talks to the user and writes only through AIDE tools, plus the brain's own tools for an approved brain-side migration. The maintainer is a precondition-gated cleanup pass: it runs once per closed feature (delegated by the orchestrator after QA passes and the retro is promoted to brain) to remove the per-module ephemerals (`brief.aide`, `plan.aide`, `todo.aide`) through the `aide_cleanup` MCP tool, which enforces the checkbox preconditions in code. The project-wide `.aide/session.aide` is never deleted. It is authored by `aide-spec-writer` — the same structured-file writer that owns `.aide` frontmatter — invoked when tracked work first starts (CREATE) and kept up to date as the orchestrator works (UPDATE whenever anything changes what it says). The spec-writer transcribes orchestrator-supplied state; it does not interview the user and does not invent content.

`aide_init` also installs one agent outside the pipeline: `kanban-maintainer` (sonnet), at `.claude/agents/kanban/`. It is the board agent — it reads the project's kanban board and tasks and returns a compact report, and carries out board changes the caller has already approved with the user; it never talks to the user. It ships as a pair with the `kanban` skill, which routes every board read and write to it; neither depends on AIDE. The `/aide` orchestrator uses it through the `kanban` skill for board bookkeeping — it has no pipeline phase.

## Skills

AIDE ships twenty canonical skills that `aide_init` installs to `.claude/skills/`. Only `aide` is user-invocable: the user types `/aide` and talks to the agent, and every other skill is hidden from the `/` menu (`user-invocable: false`) yet still runs whenever a request matches its description. AIDE ships no slash commands.

| Skill | Purpose |
|---|---|
| `study-playbook` | Navigate the coding playbook top-down to load conventions before writing or reviewing code |
| `brain` | Signpost — tells agents when a task needs cross-project knowledge external to the repo, and routes them through `aide-brain` |
| `aide` | What `/aide` loads: runs `aide-observer`, then `aide-orchestrator` |
| `aide-orchestrator` | The pipeline orchestrator — boot sequence, phase routing, delegation to the pipeline agents. Run only by `aide` |
| `aide-observer` | Opens and keeps the session's observer: reports the session start, starts the observer, stops on a HALT (another session of the project is open) or a BLOCKED (the observer cannot start), and reports every pipeline action. The `aide` skill runs it first |
| `aide-handoff` | Records pipeline state to `.aide/session.aide` by delegating the write to `aide-spec-writer` |
| `kanban` | Works the project's kanban board (create, work, manage, move, complete, stash, review); routes board reads and writes to `kanban-maintainer`. Works in any project, AIDE or not |
| `aide-brain-author` | Writes a brain config for any backend, section by section with the user, from the bundled template and each section's published purpose; `aide-brain config` hands off to it for any backend other than the bundled default |
| `aide-spec`, `aide-research`, `aide-synthesize`, `aide-plan`, `aide-build`, `aide-qa`, `aide-fix` | One per pipeline phase, each naming the agent that runs it and its checklist |
| `aide-align`, `aide-refactor` | The alignment check and the refactor flow, outside the feature pipeline |
| `aide-brain` | The brain interface, and its `config` mode that creates, repairs, wires and seeds the brain config |
| `aide-upgrade` | The upgrade wizard: brings installed AIDE files up to the running version one category at a time and removes files AIDE no longer ships |
| `aide-update-playbook` | Coding playbook maintenance through the brain's playbook-update methodology |

The `aide-architect` and `aide-auditor` agents declare `study-playbook` in their frontmatter to load conventions before planning. Host teams build their own coding playbook inside the brain — an external, team-shareable knowledge store that the `brain` skill points at and the `aide-brain` skill navigates.
