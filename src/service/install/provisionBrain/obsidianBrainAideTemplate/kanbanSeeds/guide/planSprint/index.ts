/**
 * Seed text for the Plan Sprint guide at `kanban/guide/plan-sprint.md`,
 * carried by the template's `kanban-plan-sprint` contract section.
 *
 * Obsidian-specific by design: wiki links and the `mcp__brain__*` tools.
 * Planning a sprint sets the `sprint` field on the chosen backlog tasks and
 * writes the sprint note with its links; it never moves a file.
 *
 * The text lands in the brain exactly as written here (ending in one newline);
 * the config seeding step splits the frontmatter from the body when writing.
 */
export default `---
tags:
  - tasks
  - workflow
---
# Plan Sprint

Part of [[kanban/kanban|Kanban]]. Read it first: its project, folder, task, sprint, roadmap and brain tool rules apply to every step below.

Create a planned sprint, or change one that is still planned, and choose its tasks from the backlog. Planning never moves a file: the tasks stay in \`backlog/\` until [[kanban/guide/start-sprint|Start Sprint]] moves them onto the board.

## Step 1 — Determine the project

Get the project tag (see Project in [[kanban/kanban|Kanban]]).

## Step 2 — Name the sprint

List \`kanban/<project>/sprints/\` and read each sprint note's frontmatter.

- **A new sprint:** ask the user for its name, goal, start date and end date. The name follows the naming rule in [[kanban/kanban|Kanban]] (for example \`2026-12-s1\`) and must not already be taken.
- **An existing sprint:** it must be \`planned\`. A sprint that is \`active\` or \`closed\` cannot be planned again; tell the user and stop. Its goal and dates may change.

## Step 3 — Choose the tasks

List \`kanban/<project>/backlog/\` and show its tasks in roadmap order: read \`roadmap.md\` and list the tasks in the order they appear there, then any backlog task the roadmap does not list. Mark the tasks already in this sprint and the ones planned for another sprint.

Let the user add or remove tasks. A task already planned for another sprint is moved to this one only when the user says so.

For each chosen task, read its \`blocked-by\`. A blocker that is not done and not in this sprint or an earlier planned sprint is named to the user.

## Step 4 — Propose the plan

Show the sprint's name, goal and dates, then every task it gains or loses, with the sprint each one leaves. Name any blocker found in Step 3. Get a clear yes.

## Step 5 — Write the plan

- [ ] Set \`sprint\` to this sprint's name and update \`updated\` on each chosen task. On a task removed from this sprint, remove \`sprint\` (or set the sprint the user named) and update \`updated\`.
- [ ] Create or rewrite \`kanban/<project>/sprints/<name>.md\`:

  \`\`\`markdown
  ---
  goal: <goal>
  start: <YYYY-MM-DD>
  end: <YYYY-MM-DD>
  status: planned
  ---

  # <name>

  - [[<slug>]]
  \`\`\`

  One link per task whose \`sprint\` is this sprint.
- [ ] Remove the links of any task that left another sprint from that sprint's note.

## Step 6 — Confirm

Tell the user the sprint is planned: its name, dates and the number of tasks, and that [[kanban/guide/start-sprint|Start Sprint]] moves them onto the board.
`;
