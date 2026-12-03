---
name: aide_upgrade
description: Finds where the project's AIDE files have drifted from the version it runs and applies, one category at a time, only what the user confirms.
---

# aide_upgrade

Keeps a project's AIDE infrastructure in step with the server it runs. It never touches the user's code or their `.aide` specs.

## When to call it

When the user asks to update, sync or refresh AIDE, or when `aide_info` reports files or hooks as outdated. `aide-upgrade` runs it.

## Parameters

| Name | Required | Meaning |
|---|---|---|
| `category` | No | The category to apply. Omit it for the summary. |
| `framework` | No | `claude`, `cursor`, `windsurf` or `copilot`, to override detection. |
| `path` | No | The project root, when it is not the server's working directory. |
| `targetVersion` | No | An exact published version (`x.y.z`), to move a pinned npx entry's version. Only with no category or with `mcp`. |
| `brainChange` | No | Brain only: one stale section's marker, or `launcher`, to preview that one change. With `seedText`, a seed section's marker. |
| `beforeHash` | No | Brain only: the hash a preview returned, to apply that change. |
| `seedText` | No | Brain only, with a seed marker in `brainChange`: a seeded brain note's text exactly as read, to preview whether it is outdated. Never with `beforeHash`. |

## Categories

pointer-stub, methodology-docs, version-metadata, reference, agents, skills, retired, mcp, ide, readme, brain, hooks.

## How it works

1. **First call, no `category`:** every category with its files, their status (`matches`, `differs`, `missing`; `retired` or `edited` in the retired category) and counts, but no content. A retired category that lists any file is drift, though it counts no `differs` or `missing`.
2. **One call per confirmed category:** the tool writes the drifted files itself and returns a manifest (`updated`, `created`, `unchanged`). The agent asks the user about one category at a time.

## Special categories

- **methodology-docs:** the methodology docs under `.aide/docs/` and the `.aide/bin/aide-tree.mjs` launcher. It leaves `aide_info`'s `outdated` list only after `version-metadata` is applied too.
- **mcp:** moves an npx entry to the global `aidemd-mcp` command (installing the package first), or with `targetVersion` moves a pinned entry's version, changing only the version text. An entry that launches an older package name (`@aidemd-mcp/server` or `@aidemd-mcp/aidemd`) is drift at any version: with `targetVersion` its pin moves straight to `@aidemd-mcp/aidemd-mcp@<version>`, never through the other older name, and a `tip` names the rename. When an older package still owns the `aidemd-mcp` command, the install command handed out is `npm i -g --force @aidemd-mcp/aidemd-mcp`. A missing entry is returned for the agent to merge.
- **brain:** adds missing sections from the bundled template, then previews and applies one migration at a time: `brainChange` previews, `brainChange` plus `beforeHash` applies, and only if the file has not changed since the preview. With `seedText`, it previews one seeded note from the brain instead: `seed-change` (an older version the user never edited, with the before and after to show), `seed-current`, or `seed-customized` (edited by the user, never offered for replacement). The tool never writes the brain; on the user's yes the agent writes the new note through the brain's own tools.
- **hooks:** keeps AIDE's Claude Code hooks in this machine's uncommitted `.claude/settings.local.json`, each running the installed server directly with node, with a 10-second budget for the session-end hook. AIDE's old entries in the shared `.claude/settings.json` are removed (every other entry stays as written), and `.claude/settings.local.json` is added to the project's own `.gitignore` unless a line there already covers it. Global and per-clone git excludes don't count, because a fresh clone or a teammate wouldn't have them. A project that isn't a git repository gets no `.gitignore` line. A malformed settings file stops the category with nothing written, and without a global install it reports the install command instead.
- **ide:** writes the Zed config, and returns a command for the VS Code extension.
- **retired:** files AIDE once installed and no longer ships, such as the old `/aide:*` slash commands. The summary lists each one still on disk as `retired` (unchanged since an AIDE release) or `edited`. On the user's yes the tool removes every `retired` file and, if nothing else is left in it, the folder AIDE put them in; it keeps each `edited` file and names it. It never removes anything AIDE did not ship.
- **reference:** the tool and hook reference pages under `.aide/reference/`, its own category apart from the methodology docs. Each missing or changed page is named; one yes writes them all.

## Guarantees

- Nothing is written without the user's yes for that category, or for that one brain change.
- A seeded-note preview is read-only, and a note the user edited is never offered for replacement.
- User code and `.aide` specs are never touched.
