/**
 * Seed text for the Rank guide at `kanban/guide/rank.md`, carried by the
 * template's `kanban-rank` contract section.
 *
 * Obsidian-specific by design: wiki links and the `mcp__brain__*` tools.
 * Ranking rewrites one level of `roadmap.md` at a time — the epics, the tasks
 * of one epic, or the unplanned tasks — and keeps a blocked task after its
 * blockers unless the user confirms that exact exception by name.
 *
 * The text lands in the brain exactly as written here (ending in one newline);
 * the config seeding step splits the frontmatter from the body when writing.
 */
export default `---
tags:
  - tasks
  - workflow
---
# Rank

Part of [[kanban/kanban|Kanban]]. Read it first: its project, task, roadmap and brain tool rules apply to every step below.

Reorder the roadmap, one level at a time: the epics, the tasks of one epic, or the unplanned tasks. A task's rank is its place in \`roadmap.md\`.

## Step 1 — Determine the project

Get the project tag (see Project in [[kanban/kanban|Kanban]]). Then name the level to rank: the epics, one epic's tasks (by its slug), or Unplanned.

## Step 2 — Read the roadmap and the blockers

Read \`kanban/<project>/roadmap.md\`. With none, the roadmap starts empty with only its \`## Unplanned\` heading. Read the \`blocked-by\` of every task in the level being ranked.

## Step 3 — Propose the new order

Take the order the user asked for and show the whole new list for that level, numbered.

A task placed above one of its blockers in the same list is named to the user as \`<task>\` above its blocker \`<blocker>\`. Place it there only on a yes that names that exception. Otherwise place it right after its last blocker in the list, and say so.

Get a clear yes for the whole list.

## Step 4 — Rewrite the roadmap

Rewrite that level of \`roadmap.md\` in the approved order: the \`## [[kanban/<project>/epics/<slug>|<Title>]]\` headings for the epics level, or the numbered \`1. [[<slug>]]\` list under one heading. Leave every other level as it is.

## Step 5 — Confirm

Tell the user the level was reordered, naming any blocker exception they confirmed.
`;
