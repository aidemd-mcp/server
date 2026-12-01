/**
 * Seed text for the Plan Sprint guide at `kanban/guide/plan-sprint.md`,
 * carried by the template's `kanban-plan-sprint` contract section.
 *
 * Obsidian-specific by design: wiki links and the `mcp__brain__*` tools.
 * Planning a sprint writes the sprint note first, then sets the `sprint`
 * field on the chosen backlog tasks; planning never moves a task and no note
 * lists tasks. A rename moves the sprint note first, then changes its tasks.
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

Part of [[kanban/kanban|Kanban]]. Read it first: its project, folder, task, sprint and brain tool rules apply to every step below.

Create a planned sprint, or change one that is still planned, and choose its tasks from the backlog. Planning never moves a task: the tasks stay in \`backlog/\` until [[kanban/guide/start-sprint|Start Sprint]] moves them onto the board. To rename a sprint, do Step 1 and then Rename a sprint at the end of this guide.

## Step 1 — Determine the project

Get the project tag (see Project in [[kanban/kanban|Kanban]]).

## Step 2 — Name the sprint

List \`kanban/<project>/sprints/\` (none yet if the folder is missing) and read each sprint note's frontmatter.

- **A new sprint:** ask the user for its goal, name, start date and end date. The goal is one sentence naming one result. The name follows the naming rule and examples under Sprints in [[kanban/kanban|Kanban]]: if you suggest one, base it on the goal. It must not already be taken.
- **Several sprints, or no goal yet:** when the user wants the backlog grouped, or has not settled on a goal, propose the groups from Step 3 first, each with its goal and a suggested name. Then plan each group the user takes as its own sprint, earliest first.
- **An existing sprint:** it must be \`planned\`. A sprint that is \`active\` or \`closed\` cannot be planned again; tell the user and stop. Its goal and dates may change.

## Step 3 — Choose the tasks

List \`kanban/<project>/backlog/\` and show its tasks by \`created\`, newest first. Mark the tasks already in this sprint and the ones planned for another sprint.

Then propose the tasks that belong together, by the grouping rules under Sprints in [[kanban/kanban|Kanban]], with one reason for each. The reason says why the goal needs the task, or which part it shares. Leave the rest in the backlog. Name any group that holds one task to the user, with the rule that a sprint combines related tasks; the user decides.

Let the user add or remove tasks. Name any chosen task that doesn't fit the goal, whether it was already in the sprint or the user added it, and say why; the user decides. A task already planned for another sprint is moved to this one only when the user says so.

For each chosen task, read its \`blocked-by\`. A blocker that is not done and not in this sprint or an earlier one is named to the user.

## Step 4 — Propose the plan

Show the sprint's name, goal and dates, then every task it gains or loses, with its folder (\`backlog/\`), the sprint it leaves, the one it joins, and its epic. Give the reason for each task it gains. Name any blocker and any task that doesn't fit found in Step 3. Get a clear yes.

## Step 5 — Write the plan

In this order:

- [ ] Create or rewrite \`kanban/<project>/sprints/<name>.md\`:

  \`\`\`markdown
  ---
  goal: <goal>
  start: <YYYY-MM-DD>
  end: <YYYY-MM-DD>
  status: planned
  ---

  # <name>
  \`\`\`
- [ ] Set \`sprint\` to this sprint's name and update \`updated\` on each chosen task. On a task removed from this sprint, remove \`sprint\` (or set the sprint the user named) and update \`updated\`.

## Step 6 — Confirm

Tell the user the sprint is planned: its name, dates and the number of tasks, and that [[kanban/guide/start-sprint|Start Sprint]] moves them onto the board.

## Rename a sprint

Any sprint can be renamed, whether it is \`planned\`, \`active\` or \`closed\`. Only its name changes: its goal, dates and status stay, and no task moves.

Take the old name and the new one, which follows the naming rule in [[kanban/kanban|Kanban]], and look for both notes in \`kanban/<project>/sprints/\`:

- **Only the old note exists:** this is a new rename.
- **Both exist:** the new name is taken. Ask for another.
- **Only the new note exists:** an earlier rename was cut off, if its heading is still the old name or a task still names the old sprint. Do only what is left. Otherwise there is nothing to rename; tell the user and stop.
- **Neither exists:** tell the user and stop.

Collect every task whose \`sprint\` is the old name, in the four board columns, \`backlog/\` and \`archive/\`. If a new rename finds tasks already naming the new sprint, name them to the user: they would join it.

Show the old and new names, the sprint's goal, dates and status, and every collected task with its folder or column, the sprint name it leaves and the one it takes, and its epic. Get a clear yes. Then, in this order:

1. Move \`kanban/<project>/sprints/<old name>.md\` to \`kanban/<project>/sprints/<new name>.md\`, then change its heading to \`# <new name>\`.
2. Set \`sprint\` to the new name and update \`updated\` on each collected task.

Cut off halfway, the sprint already stands under its new name with its status and dates, and only the tasks not yet changed still name the old one. Running the rename again with the same two names finishes it. Finish a cut-off rename before any other change to the sprint's tasks.

Tell the user the sprint's new name and how many tasks now name it, and that no task names the old one.
`;
