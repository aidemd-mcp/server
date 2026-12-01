/**
 * Seed text for the Start Sprint guide at `kanban/guide/start-sprint.md`,
 * carried by the template's `kanban-start-sprint` contract section.
 *
 * Obsidian-specific by design: wiki links and the `mcp__brain__*` tools.
 * Starting a sprint marks it active first, then moves its backlog tasks into
 * Todo, so a start cut off halfway leaves the board labelled with the right
 * sprint and a rerun finishes the moves.
 *
 * The text lands in the brain exactly as written here (ending in one newline);
 * the config seeding step splits the frontmatter from the body when writing.
 */
export default `---
tags:
  - tasks
  - workflow
---
# Start Sprint

Part of [[kanban/kanban|Kanban]]. Read it first: its project, folder, task, sprint and brain tool rules apply to every step below.

Make a planned sprint the active one and move its tasks from the backlog onto the board, into Todo.

## Step 1 — Determine the project

Get the project tag (see Project in [[kanban/kanban|Kanban]]). Then name the sprint to start: the one the user named, or else the next planned sprint (by \`start\`, then name). With no planned sprint, tell the user and offer [[kanban/guide/plan-sprint|Plan Sprint]].

## Step 2 — Check that no other sprint is active

List \`kanban/<project>/sprints/\` (none yet if the folder is missing) and read each note's \`status\`.

- Another sprint is \`active\`: refuse. Name it, and tell the user to close it first with [[kanban/guide/close-sprint|Close Sprint]].
- This sprint is already \`active\`: this is a rerun. Skip Step 4 and move any of its tasks still in the backlog.
- This sprint is \`closed\`: tell the user and stop.

## Step 3 — Propose the start

List \`kanban/<project>/backlog/\` and collect every task whose \`sprint\` is this sprint. Show the sprint's name, goal and dates and every task that moves into Todo, with its epic. Get a clear yes.

## Step 4 — Mark the sprint active

Set \`status: active\` in the sprint note. Do this first, before any task moves.

## Step 5 — Move its tasks into Todo

Move every task collected in Step 3 from \`backlog/\` to \`kanban/<project>/board/todo/<slug>.md\`, updating \`updated\` on each.

## Step 6 — Confirm

Tell the user the sprint is active, with its dates, and how many tasks moved onto the board.
`;
