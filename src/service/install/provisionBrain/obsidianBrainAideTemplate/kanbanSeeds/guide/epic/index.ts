/**
 * Seed text for the Epic guide at `kanban/guide/epic.md`, carried by the
 * template's `kanban-epic` contract section.
 *
 * Obsidian-specific by design: wiki links and the `mcp__brain__*` tools.
 * An epic is one note under the project's `epics/` folder; a task belongs to
 * it through its own `epic` field, and the epic's section in `roadmap.md`
 * lists its tasks in rank order until the epic is marked done.
 *
 * The text lands in the brain exactly as written here (ending in one newline);
 * the config seeding step splits the frontmatter from the body when writing.
 */
export default `---
tags:
  - tasks
  - workflow
---
# Epic

Part of [[kanban/kanban|Kanban]]. Read it first: its project, task, epic, roadmap and brain tool rules apply to every step below.

Create an epic, edit one, change which tasks belong to it, or mark it done.

## Step 1 — Determine the project

Get the project tag (see Project in [[kanban/kanban|Kanban]]). List \`kanban/<project>/epics/\` and read each epic note's frontmatter.

## Step 2 — Gather the epic's details

- **Creating:** ask for the title and goal, and take a target date only if the user gives one. The slug is made from the title like a task's slug (see Tasks in [[kanban/kanban|Kanban]]) and must be unique among the project's epics.
- **Editing:** take the fields the user wants to change, or the tasks to add to or remove from the epic.

## Step 3 — Propose the change

- A new epic: show its title, goal, target and slug, and its roadmap section, placed last among the epics unless the user ranks it.
- A task added to the epic: its roadmap entry moves to the end of this epic's list. A task removed: its entry moves to the end of \`## Unplanned\`, or to the end of the other epic the user names. Name each move.
- A task never lands above one of its blockers in the same list unless the user confirms it by name: \`<task>\` above its blocker \`<blocker>\`.

Get a clear yes.

## Step 4 — Write the epic and its links

- [ ] Create or rewrite \`kanban/<project>/epics/<slug>.md\`:

  \`\`\`markdown
  ---
  title: <title>
  goal: <goal>
  target: <YYYY-MM-DD — omit this line if none>
  status: <open for a new epic; unchanged when editing>
  ---

  # <title>

  - [[<task-slug>]]
  \`\`\`

  One link per task whose \`epic\` is this epic.
- [ ] Set or remove \`epic\` on each task added or removed, and update \`updated\`.
- [ ] Rewrite \`roadmap.md\`: add the epic's heading \`## [[kanban/<project>/epics/<slug>|<Title>]]\` with its numbered task list, and move each changed task's entry as approved.

## Step 5 — Mark an epic done

Only on the user's yes: set \`status: done\` in the epic note and remove its section from \`roadmap.md\`. Its tasks keep their \`epic\` field and still count in the epic.

## Step 6 — Confirm

Tell the user what changed: the epic created, edited or marked done, and each task that moved in the roadmap.
`;
