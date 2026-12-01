/**
 * Seed text for the Manage guide at `kanban/guide/manage.md`, carried by the
 * template's `kanban-manage` contract section.
 *
 * Obsidian-specific by design: wiki links and the `mcp__brain__*` tools.
 * The active sprint's board columns and the backlog, grouped by planned
 * sprint, are listed to show the project's tasks, and the index's cleanup
 * rules are checked and offered to the user.
 *
 * The text lands in the brain exactly as written here (ending in one newline);
 * the config seeding step splits the frontmatter from the body when writing.
 */
export default `---
tags:
  - tasks
  - workflow
---
# Manage

Part of [[kanban/kanban|Kanban]]. Read it first: its project, folder, task, sprint, cleanup and brain tool rules apply to every step below.

View the active sprint's board and the backlog, apply the cleanup rules, and move tasks.

## Step 1 — Determine the project

Get the project tag (see Project in [[kanban/kanban|Kanban]]).

## Step 2 — List the tasks

List \`kanban/<project>/sprints/\` (none yet if the folder is missing) and read each sprint note's frontmatter to find the active sprint and the planned ones. Then list the board columns \`board/todo/\`, \`board/in-progress/\`, \`board/in-review/\` and \`board/done/\`, and \`backlog/\`, all under \`kanban/<project>/\` (a missing folder is empty). For each task, read its frontmatter (\`priority\`, \`type\`, \`project\`, \`sprint\`, \`epic\`, \`created\`, \`updated\`) and its \`# <Title>\` line. Group and order them as Listing Tasks in [[kanban/kanban|Kanban]] says.

## Step 3 — Check the cleanup rules

Check every task and sprint against the Cleanup Rules in [[kanban/kanban|Kanban]]: long titles, stale In Review tasks, wrong or missing \`project\` fields, two active sprints and tasks outside the active sprint. Collect what you find; change nothing yet.

## Step 4 — Present tasks and findings

Show the user the active sprint and its board, then the backlog, then the cleanup findings, in a compact format:

\`\`\`
Sprint first-release (1 Dec – 12 Dec): Customers can start using the product

Todo
  redesign-header — p2: Redesign the header

In Progress
  update-api — p1: Update the API endpoints

In Review
  update-docs — p3: Update the docs (in review 21 days)

Done: 4 tasks

Backlog — first-release (not yet on the board)
  fix-login-bug — p1 bug: Fix login bug on mobile

Backlog — better-search (15 Dec – 26 Dec)
  add-search-filter — p2: Add a search filter
  update-search-index — p3: Update the search index (in board/todo/)

Backlog — unassigned
  add-email-validation — p2: Add email validation

Cleanup
  update-docs has been in In Review for 21 days — complete it to Done?
\`\`\`

With no active sprint, the first line says so and names the next planned sprint, and the board is empty. If the project has no tasks, tell the user and stop.

Then ask: "Which tasks do you want to move, and which cleanup items should I apply?"

Accept natural answers such as:

- "move fix-login-bug to Todo"
- "move update-docs to Done"
- "put redesign-header back in the backlog for better-search"

Valid targets: \`Todo\`, \`In Progress\`, \`In Review\`, \`Done\` and \`Backlog\`.

Every move needs a yes. The approval names the task, where it is, its target, its sprint (the one it joins or leaves, when the move crosses between the backlog and the board) and its epic. A move that crosses between the backlog and the board changes the task's sprint. With no active sprint, a move from the backlog to the board is not applied: tell the user no sprint is active and offer [[kanban/guide/start-sprint|Start Sprint]].

## Step 5 — Apply what the user approved

For each approved change:

- **Move between board columns:** move the file to \`kanban/<project>/board/<target column folder>/<slug>.md\` and update its \`updated\` field.
- **Move from the backlog to the board:** set \`sprint\` to the active sprint, move the file to the target column's folder under \`board/\` and update \`updated\`.
- **Move from the board to the backlog:** remove \`sprint\`, or set it to the planned sprint the user named; move the file to \`backlog/\` and update \`updated\`.
- **Fix a title or a project field:** apply the fix as the Cleanup Rules in [[kanban/kanban|Kanban]] say, and update \`updated\`.
- **Other cleanup items:** apply the fix the finding offered and the user chose, through the operation that owns it (finish a sprint start or close with [[kanban/guide/start-sprint|Start Sprint]] or [[kanban/guide/close-sprint|Close Sprint]]).

Never change \`created\`.

## Step 6 — Confirm

Tell the user what changed, one line per task. Ask whether they want to change anything else. If yes, return to Step 4. If no, stop.
`;
