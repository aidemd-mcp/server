/**
 * Seed text for the Epic guide at `kanban/guide/epic.md`, carried by the
 * template's `kanban-epic` contract section.
 *
 * Obsidian-specific by design: wiki links and the `mcp__brain__*` tools.
 * An epic is one note under the project's `epics/` folder; a task belongs to
 * it through its own `epic` field and no note lists its tasks.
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

Part of [[kanban/kanban|Kanban]]. Read it first: its project, task, epic and brain tool rules apply to every step below.

Create an epic, edit one, change which tasks belong to it, or mark it done.

## Step 1 — Determine the project

Get the project tag (see Project in [[kanban/kanban|Kanban]]). List \`kanban/<project>/epics/\` (none yet if the folder is missing) and read each epic note's frontmatter.

## Step 2 — Gather the epic's details

- **Creating:** ask for the title and goal, and take a target date only if the user gives one. The slug is made from the title like a task's slug (see Tasks in [[kanban/kanban|Kanban]]) and must be unique among the project's epics.
- **Editing:** take the fields the user wants to change, or the tasks to add to or remove from the epic.

## Step 3 — Propose the change

- A new epic: show its title, goal, target and slug.
- Each task added or removed: name it with its folder or column, its sprint and the epic it leaves or joins.

Get a clear yes.

## Step 4 — Write the epic

- [ ] Create or rewrite \`kanban/<project>/epics/<slug>.md\`:

  \`\`\`markdown
  ---
  title: <title>
  goal: <goal>
  target: <YYYY-MM-DD — omit this line if none>
  status: <open for a new epic; unchanged when editing>
  ---

  # <title>
  \`\`\`
- [ ] Set or remove \`epic\` on each task added or removed, and update \`updated\`.

## Step 5 — Mark an epic done

Only on the user's yes: set \`status: done\` in the epic note. Its tasks keep their \`epic\` field and still count in the epic.

## Step 6 — Confirm

Tell the user what changed: the epic created, edited or marked done, and each task that joined or left it.
`;
