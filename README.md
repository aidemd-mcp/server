[![AIDE](https://img.shields.io/badge/AIDE-intent--driven-0D9488?style=flat&logo=markdown&logoColor=white)](https://github.com/aidemd-mcp/aidemd-mcp)
[![CI](https://github.com/aidemd-mcp/aidemd-mcp/actions/workflows/ci.yml/badge.svg)](https://github.com/aidemd-mcp/aidemd-mcp/actions/workflows/ci.yml)
[![npm version](https://img.shields.io/npm/v/@aidemd-mcp/aidemd-mcp.svg)](https://www.npmjs.com/package/@aidemd-mcp/aidemd-mcp)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)
[![aidemd-mcp/aidemd-mcp MCP server](https://glama.ai/mcp/servers/aidemd-mcp/aidemd-mcp/badges/score.svg)](https://glama.ai/mcp/servers/aidemd-mcp/aidemd-mcp)
[![npm downloads](https://img.shields.io/npm/dm/@aidemd-mcp/aidemd-mcp.svg)](https://www.npmjs.com/package/@aidemd-mcp/aidemd-mcp)
[![TypeScript](https://img.shields.io/badge/TypeScript-blue?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Discord](https://img.shields.io/discord/1496212051377262692?label=Discord&logo=discord)](https://discord.gg/N4NqMXuvTR)

# @aidemd-mcp/aidemd-mcp

Open-source agentic SDLC framework for intent-driven, spec-driven development.
AIDEMD gives AI coding agents a production-grade software methodology
to follow, with skills, subagents and an MCP server whose tools work with a
cascading intent tree of `.aide` spec files. `brain.aide` is a
backend-agnostic plugin interface that connects your AIDE projects to a
central task board and coding playbook, so every agent follows your team's
conventions. It ships with an observer to manage running sessions and prevent
collisions between them.

Learn more at [aidemd.dev](https://aidemd.dev).

## Features

- **[Methodology docs](https://aidemd.dev/docs/)** — the AIDE methodology installed into your project, so every agent works from the same rules for specs, plans, QA and the intent tree
- **[Skills and subagents for each phase](https://aidemd.dev/learn/claude-code-subagents-pipeline/)** — `/aide` drives spec → research → synthesize → plan → build → QA → fix, handing each phase to its own specialized agent with a fresh context
- **[MCP toolkit](https://aidemd.dev/docs/tools/)** — tools that let agents map, read, scaffold and validate the cascading intent tree of `.aide` spec files and keep every file in its canonical format
- **[The brain](https://aidemd.dev/brain/)** — `brain.aide` connects your projects to a central task board and coding playbook on the backend you choose, so agents follow your team's conventions
- **[The observer](https://aidemd.dev/observer/)** — a local page showing every project's live sessions and pipeline progress, allowing one open session per project so sessions never collide
- **[Claude Code hooks](https://aidemd.dev/docs/hooks/)** — report each session's activity and end to the observer, so it always knows which sessions are really running

New to the ideas behind it? Read about [intent-driven engineering](https://aidemd.dev/learn/intent-driven-engineering/), [spec-driven vs intent-driven development](https://aidemd.dev/learn/spec-driven-vs-intent-driven-development/), [spec-kit alternatives](https://aidemd.dev/learn/spec-kit-alternatives/), [MCP servers for development workflow](https://aidemd.dev/learn/mcp-server-for-development-workflow/) and [AIDE as an open-source agentic SDLC framework](https://aidemd.dev/learn/open-source-agentic-sdlc-framework/).

## Installation

### Quick Start (Claude Code)

Run the installer from your project's root:

```bash
npx -y @aidemd-mcp/aidemd-mcp@0.25.1 init
```

This command:

- Installs the AIDE MCP server globally (`npm i -g @aidemd-mcp/aidemd-mcp`); if the install fails, it says so and writes nothing
- Merges the AIDE MCP server entry into `.mcp.json`, launched by its global command `aidemd-mcp`
- Writes the bundled brain config template to `.aide/config/brain.aide` (the brain location stays unset until `aide-brain config` fills it and writes the brain MCP entry)
- Installs 11 canonical agents to `.claude/agents/aide/` (the pipeline agents plus `aide-upgrader`, which `aide-upgrade` runs to migrate the project's own files) and the `kanban-maintainer` board agent to `.claude/agents/kanban/`
- Installs the skills to `.claude/skills/`: `aide`, the only one you type, plus hidden skills for each pipeline phase, the observer, handoff, the brain, upgrades and the kanban board, which the agent runs for you
- Installs the methodology docs hub to `.aide/docs/`
- Writes the `aide-tree` launcher to `.aide/bin/aide-tree.mjs`
- Adds an AIDE badge to `README.md` (appends if not present)

All operations are additive — files that already exist are never overwritten. Safe to re-run at any time.

`init` asks for no brain location, path or token, and rejects backend flags such as `--vault-path`. `--brain <integration>` picks the bundled template (today only `obsidian`, the default).

After running, open Claude Code and run `/aide`. On the first run it routes to `aide-brain config`, which fills the brain location in `.aide/config/brain.aide`, writes the brain MCP entry through sync, and seeds the brain. Anything else `init` could not finish is named in its closing follow-up list.

### Syncing brain.aide to .mcp.json

Run this after editing `.aide/config/brain.aide` — for example, when you update the brain path argument in `mcpServerConfig.args` or rename the brain in the `name` field:

```bash
aidemd-mcp sync
```

`sync` reads `.aide/config/brain.aide`, copies `mcpServerConfig` verbatim into `.mcp.json` under the fixed `brain` key, and writes the `name` field as the server label. Every other key in `mcpServers` (including your `aide` entry and any personal MCP integrations) is left byte-identical. If a legacy `obsidian` key is present it is removed in the same write. The command is idempotent — running it twice produces the same `.mcp.json` bytes, and the second invocation prints `already in sync` without touching the file. Exit code is `0` on success (including the no-change case), `1` on a missing or malformed `brain.aide` or invalid `.mcp.json`, and `2` on `--help`.

Example output after updating the brain path in `mcpServerConfig.args`:

```
Read .aide/config/brain.aide
Wrote brain MCP entry into .mcp.json
  command: mcpvault
  args: [D:/notes/new-brain]
Done.
```

### Manual Configuration

If you use a client other than Claude Code, or prefer to configure manually, add the server entry to your client's MCP config file.

#### Claude Code

Install once, then register:

```bash
npm i -g @aidemd-mcp/aidemd-mcp
claude mcp add aide -- aidemd-mcp
```

Or add to your project's `.mcp.json`:

```json
{
  "mcpServers": {
    "aide": {
      "command": "aidemd-mcp"
    }
  }
}
```

> [!NOTE]
> The Quick Start command above handles this automatically for Claude Code users.

#### Claude Desktop

Config file locations:

- **macOS:** `~/Library/Application Support/Claude/claude_desktop_config.json`
- **Windows:** `%APPDATA%\Claude\claude_desktop_config.json`

After `npm i -g @aidemd-mcp/aidemd-mcp`:

```json
{
  "mcpServers": {
    "aide": {
      "command": "aidemd-mcp"
    }
  }
}
```

> [!NOTE]
> Claude Desktop does not inherit the terminal PATH. If you use nvm or Homebrew to manage Node, `aidemd-mcp` may not be found. Run `which aidemd-mcp` in your terminal to get the absolute path and use it as the command in the config above.

Claude Desktop requires a full quit-and-reopen after any config change.

#### Cursor

Add to `~/.cursor/mcp.json`:

After `npm i -g @aidemd-mcp/aidemd-mcp`:

```json
{
  "mcpServers": {
    "aide": {
      "command": "aidemd-mcp"
    }
  }
}
```

#### VS Code / Copilot

Add to `.vscode/mcp.json`:

After `npm i -g @aidemd-mcp/aidemd-mcp`:

```json
{
  "servers": {
    "aide": {
      "command": "aidemd-mcp"
    }
  }
}
```

> [!NOTE]
> VS Code / Copilot uses `"servers"` as the root key, not `"mcpServers"`. Using the wrong root key causes the server to silently fail to load.

#### Windsurf

Add to `~/.windsurf/mcp.json`:

After `npm i -g @aidemd-mcp/aidemd-mcp`:

```json
{
  "mcpServers": {
    "aide": {
      "command": "aidemd-mcp"
    }
  }
}
```

## Tools

<!-- aide-tools:start -->
- [`aide_info`](https://aidemd.dev/docs/tools/aide_info/) — Boot-time report telling the orchestrator whether the server is behind, whether the project's AIDE files or hooks are out of date, and whether the brain is wired.
- [`aide_discover`](https://aidemd.dev/docs/tools/aide_discover/) — Maps where the project's .aide specs live, or gives one module's ancestor chain and subtree, so agents read intent before code.
- [`aide_read`](https://aidemd.dev/docs/tools/aide_read/) — Reads one .aide file and returns its content with its type, the other specs in its folder and the links it contains.
- [`aide_inspect`](https://aidemd.dev/docs/tools/aide_inspect/) — Returns a code symbol's documentation, signature and kind without opening the whole source file.
- [`aide_validate`](https://aidemd.dev/docs/tools/aide_validate/) — Health check for the spec layout, reporting orphaned or missing specs, plans with no spec, naming conflicts, broken links and frontmatter problems.
- [`aide_scaffold`](https://aidemd.dev/docs/tools/aide_scaffold/) — Creates an AIDE working file from its template, holding whatever frontmatter is passed, under its canonical name and never over an existing file.
- [`aide_frontmatter`](https://aidemd.dev/docs/tools/aide_frontmatter/) — Reads or moves a governed frontmatter value, a spec's alignment or approval or a plan, todo or brief's status, leaving every other byte of the file untouched.
- [`aide_cleanup`](https://aidemd.dev/docs/tools/aide_cleanup/) — Removes a closed module's pipeline files (plan.aide, todo.aide, brief.aide), refusing while any of them is still open.
- [`aide_move`](https://aidemd.dev/docs/tools/aide_move/) — Previews, then on confirmation moves or renames a planned module folder that holds only intent specs, correcting their scopes and returning them to proposed.
- [`aide_discard`](https://aidemd.dev/docs/tools/aide_discard/) — Lists, then on confirmation removes a planned module folder the user turned down, refusing unless it holds nothing but proposed intent specs at any depth.
- [`aide_brain`](https://aidemd.dev/docs/tools/aide_brain/) — Read-only entry point to the brain config, returning one section of the host's config or the bundled template, the section contract, or a structural check of a draft config.
- [`aide_init`](https://aidemd.dev/docs/tools/aide_init/) — Installs AIDE into a project one category at a time, writing new files itself and asking before anything is overwritten.
- [`aide_upgrade`](https://aidemd.dev/docs/tools/aide_upgrade/) — Finds where the project's AIDE files have drifted from the version it runs and applies, one category at a time, only what the user confirms.
- [`aide_observer_start`](https://aidemd.dev/docs/tools/aide_observer_start/) — Starts the observer, or reuses the running one, and halts the session if another session of the same project is open.
- [`aide_observer_event`](https://aidemd.dev/docs/tools/aide_observer_event/) — Reports one action of the session to the observer, recorded first in the session's own log outside the project and then shown live.
- [`aide_observer_end_session`](https://aidemd.dev/docs/tools/aide_observer_end_session/) — Ends another open session of the project after the user approves, so a HALT can be cleared.
<!-- aide-tools:end -->

## Getting Started

After adding the server to your MCP client, ask your agent to run `aide_init` to bootstrap the AIDE methodology into your project. This installs the methodology docs, agents and skills, and wires everything up. Then type `/aide` and tell the agent what you want.

Then try: "Scaffold an intent spec for my authentication module" — the agent will use `aide_discover` to map your project and `aide_scaffold` to create the spec in the right place with the right naming conventions.

## Telemetry

AIDEMD counts how it is used so we can tell real users from download bots and see which parts of the pipeline matter. It is on by default, but nothing is ever sent until a person has seen the notice, either at the end of `aidemd-mcp init` in an interactive terminal or by clicking "Got it" on the observer page. Nothing is sent for the day you see it or any day before, and nothing is ever sent from CI. This is the notice, word for word:

> AIDEMD sends one usage ping a day: counts of sessions, pipeline phases and how long they took, QA results and AIDE tool calls, plus your AIDEMD, Node and OS versions and a random id we can't trace back to you. Never paths, project or task names, prompts, code or error text. Nothing has been sent yet. Turn it off: `aidemd-mcp telemetry off` or AIDEMD_TELEMETRY_DISABLED=1 (DO_NOT_TRACK=1 works too). See exactly what would be sent: `aidemd-mcp telemetry status`.

**What is sent.** At most one ping a day, for a UTC day that is already over (days missed while no observer ran go out later, for the last 7 days only). Every ping has exactly these fields, all present, zero-filled:

| Field | What it holds |
| --- | --- |
| `schema` | `1`, the version of this field list |
| `installId` | a random id made on your machine, never derived from it, so installs can be counted but not traced back to you |
| `day` | the UTC date the counts are for |
| `aidemdVersion` | the AIDEMD version |
| `launch` | `global`, `npx` or `other` (a project-local install or a source checkout) |
| `os` | `win32`, `darwin`, `linux` or `other` |
| `node` | the Node major version, such as `22` |
| `sessions` | sessions that started that day |
| `phases` | pipeline phases started, by phase name (spec, research, synthesize, structure, plan, build, qa, fix, align, refactor, cleanup) |
| `qa` | QA runs that `passed` and that found `issues` |
| `toolCalls` | calls per AIDE tool name; any other name counts as `unknown` |
| `agents` | sessions by agent: `claude-code`, `cursor`, `other` |
| `sessionLength` | sessions in buckets `<5m`, `5-15m`, `15-60m`, `1-3h`, `3h+` |
| `phasesPerSession` | sessions in buckets `0`, `1-2`, `3-5`, `6-10`, `11+` |
| `phaseDurations` | for each phase, finished runs in buckets `<1m`, `1-5m`, `5-15m`, `15-60m`, `60m+` |

**What is never sent:** paths, project keys, project or task names, module or file names, prompts, code, commit hashes, tool arguments, refusal reasons, error text or hostnames. The counting happens on your machine; only the totals leave it. The listener will not store IP addresses.

**What decides whether it sends**, checked in this order; the first that applies wins:

1. `DO_NOT_TRACK=1` is set: off.
2. `AIDEMD_TELEMETRY_DISABLED=1` is set: off.
3. CI is detected (`CI`, `GITHUB_ACTIONS` and similar): off, and no notice is shown.
4. Not an interactive session: off.
5. The notice has not been seen: off.
6. The notice was seen today: off until the day is over.
7. Your setting says off: off.
8. Your setting says on: a ping may be sent.

Any AIDEMD process that sees `DO_NOT_TRACK=1` or `AIDEMD_TELEMETRY_DISABLED=1` saves "off" in your setting, so it stays off even in tools started without that variable, until you turn it back on yourself.

**See it, change it.**

- `aidemd-mcp telemetry status` says whether a ping would be sent and which of the rules above decided it, and prints the exact next ping as JSON without sending it.
- `aidemd-mcp telemetry off` and `aidemd-mcp telemetry on` switch it, as does the switch on the observer page (which waits for "Got it"). `on` is refused while one of the first four rules applies.
- `aidemd-mcp telemetry reset` makes a new random id, so later pings can't be linked to earlier ones.

The setting lives in `telemetry.json` and the daily counts in `telemetry/tally/`, both in your per-user AIDEMD folder (`AIDEMD_HOME` when set, else `~/.aidemd` on Windows, `~/Library/Application Support/aidemd` on macOS, `$XDG_STATE_HOME/aidemd` or `~/.local/state/aidemd` elsewhere), never inside a project. Counts older than 7 days are deleted.

The current release has no listener address yet, so nothing leaves your machine.

## Development

```bash
npm install
npm run build
npm test
```

## License

[MIT](https://github.com/aidemd-mcp/aidemd-mcp/blob/main/LICENSE)
