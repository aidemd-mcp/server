/**
 * Seed text for the Close Sprint guide at `kanban/guide/close-sprint.md`,
 * carried by the template's `kanban-close-sprint` contract section.
 *
 * Obsidian-specific by design: wiki links and the `mcp__brain__*` tools.
 * Closing a sprint asks once where unfinished tasks go (a planned sprint, a
 * new sprint or the unassigned backlog), writes a new sprint's note first,
 * returns the unfinished tasks to the backlog, moves the Done tasks to the
 * archive and marks the sprint closed last, so a close cut off halfway is
 * still the active sprint and a rerun finishes it.
 *
 * The text lands in the brain exactly as written here (ending in one newline);
 * the config seeding step splits the frontmatter from the body when writing.
 */
export default `---
tags:
  - tasks
  - workflow
---
# Close Sprint

Part of [[kanban/kanban|Kanban]]. Read it first: its project, folder, task, sprint and brain tool rules apply to every step below.

End the active sprint. Its unfinished tasks go back to the backlog, its Done tasks go to the archive, and the board is left empty for the next sprint.

## Step 1 — Determine the project and the active sprint

Get the project tag (see Project in [[kanban/kanban|Kanban]]). List \`kanban/<project>/sprints/\` (none yet if the folder is missing) and find the sprint whose \`status\` is \`active\`. With none, tell the user there is no sprint to close and stop. With two, name both and ask which one to close.

## Step 2 — Ask where unfinished tasks go

List the board columns \`board/todo/\`, \`board/in-progress/\` and \`board/in-review/\` under \`kanban/<project>/\` (a missing folder is empty). If no task is there, do not ask. Otherwise ask once, for all of them, and never choose for the user, where they go:

- **A planned sprint:** every planned sprint, by name and dates.
- **A new sprint:** ask for its name, goal, start date and end date. It takes the naming rule and fields of [[kanban/guide/plan-sprint|Plan Sprint]].
- **The unassigned backlog.**

## Step 3 — Propose the close

Show every unfinished task with where it goes (\`backlog/\`, and the sprint it joins or none) and its epic, and every task in \`board/done/\` going to the archive, with the sprint it keeps and its epic. For a new sprint, show its name, goal and dates too, so one yes covers creating it. Get a clear yes.

## Step 4 — Return unfinished tasks to the backlog

When a new sprint was chosen, write its note first, as [[kanban/guide/plan-sprint|Plan Sprint]] does, with \`status: planned\`. Then move every task in \`board/todo/\`, \`board/in-progress/\` and \`board/in-review/\` to \`kanban/<project>/backlog/<slug>.md\`. Set its \`sprint\` to the sprint named in Step 2, or remove it for the unassigned backlog, and update \`updated\`.

## Step 5 — Archive the Done tasks

Move every task in \`board/done/\` to \`kanban/<project>/archive/<slug>.md\` and update \`updated\`. Its \`sprint\` and \`epic\` stay as they are.

## Step 6 — Mark the sprint closed

Set \`status: closed\` in the sprint note. Do this last. A rerun while the sprint is still \`active\` finishes whatever moves remain. After a close cut off once the new sprint's note was written, the rerun offers that sprint among the planned ones.

## Step 7 — Confirm

Tell the user the sprint is closed: how many tasks went back to the backlog (and to which sprint) and how many were archived.
`;
