/**
 * Seed text for the Move guide at `kanban/guide/move.md`, carried by the
 * template's `kanban-move` contract section.
 *
 * Obsidian-specific by design: wiki links and the `mcp__brain__*` tools.
 * Moving a task is moving one file between its project's board columns and
 * backlog; a move that crosses between the backlog and the board also changes
 * the task's sprint and is proposed first.
 *
 * The text lands in the brain exactly as written here (ending in one newline);
 * the config seeding step splits the frontmatter from the body when writing.
 */
export default `---
tags:
  - tasks
  - workflow
---
# Move

Part of [[kanban/kanban|Kanban]]. Read it first: its project, folder, task, sprint and brain tool rules apply to every step below.

Move the current session's task to a specified board column or to the backlog. The task is inferred from the session. The user provides the target inline (for example "move to todo", "move to in review", "move to the backlog").

## Step 1 — Parse the target

Extract the target from the request. Match it against the valid targets (case-insensitive):

- \`Todo\`
- \`In Progress\`
- \`In Review\`
- \`Done\`
- \`Backlog\`

If no target is found in the message, ask: "Which column?"

## Step 2 — Identify the task from session context

Look back through the current conversation for the task being worked on this session. Signals, in priority order:

1. A task picked through Work and moved to In Progress.
2. A task moved through Manage during this session.
3. A task file read or referenced during the session.

If no task can be identified, tell the user and stop.

## Step 3 — Determine the project

Get the project tag (see Project in [[kanban/kanban|Kanban]]).

## Step 4 — Find the task

Look for \`<slug>.md\` in the project's board columns under \`kanban/<project>/board/\` and in \`kanban/<project>/backlog/\`. If it is not found, tell the user and stop. If it is already in the target, tell the user and stop.

## Step 5 — Propose the move

Propose every move first. The approval names the task, where it is and its target, its sprint (the one it joins or leaves, when the move crosses between the backlog and the board) and its epic. Get a clear yes.

- From the backlog onto the board: the task joins the active sprint, named. With no active sprint, tell the user and stop.
- From the board to the backlog: the task leaves the active sprint, named, and goes back unassigned, or into the planned sprint the user names.

## Step 6 — Move the task

Move the file to \`kanban/<project>/board/<target column folder>/<slug>.md\`, or to \`kanban/<project>/backlog/<slug>.md\` for Backlog, and update its \`updated\` field to the current datetime (\`YYYY-MM-DDTHH:MM:SS\`). For a move that changed the sprint, in the same change set or remove its \`sprint\` field as approved.

## Step 7 — Confirm

Tell the user: "\`<slug>\` moved to <Target>." Add the sprint it joined or left when it changed.
`;
