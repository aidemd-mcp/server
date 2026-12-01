/**
 * Seed text for the Create guide at `kanban/guide/create.md`, carried by the
 * template's `kanban-create` contract section.
 *
 * Obsidian-specific by design: wiki links, the `Related:` line, the
 * `mcp__brain__*` tools. A task is created by writing one file into its
 * project's backlog (or a board column when it joins the active sprint); its
 * sprint and epic are its own fields, so there is no board file or list to
 * update.
 *
 * The text lands in the brain exactly as written here (ending in one newline);
 * the config seeding step splits the frontmatter from the body when writing.
 */
export default `---
tags:
  - tasks
  - workflow
---
# Create

Part of [[kanban/kanban|Kanban]]. Read it first: its project, folder, task, sprint, epic and brain tool rules apply to every step below.

Create a new task.

## Who does what

The caller talks to the user and gathers the task details (Step 1), proposes where the task lands and gets a clear yes (Step 2). The \`kanban-maintainer\` agent writes the task (Step 3) and reports back. The caller confirms to the user (Step 4).

## Step 1 — Gather task details

Take whatever the user already provided (title, priority, a sprint, an epic, blockers, related tasks, a target date).

A title and a priority are required.

- No title provided: ask "What's the task?"
- No priority provided: ask with these options:
  - \`p0\` — critical / blocks work
  - \`p1\` — high / should do soon
  - \`p2\` — low / nice to have
  - \`p3\` — lowest / cleanup, someday
- Title longer than about 100 characters: propose a shorter title and move the rest into the description.
- Title is vague: optionally ask for a short description. Skip this if the title is self-explanatory.
- If the user's request names a kind of work (a bug, a deploy, hardening, housekeeping), take it as \`TYPE\`. Do not ask for it; without one, \`TYPE\` is none.
- \`--sprint <name>\` (or the words) sets \`SPRINT\`. Without one, \`SPRINT\` is none.
- The user may name an \`EPIC\` (an existing epic's slug), \`BLOCKED_BY\` and \`RELATED\` (slugs of tasks in the same project) and a \`TARGET\` date. Do not ask for them; each is none unless given.

After this step you have \`TITLE\`, \`PRIORITY\`, \`TYPE\`, \`DESCRIPTION\`, \`SPRINT\`, \`EPIC\`, \`BLOCKED_BY\`, \`RELATED\` and \`TARGET\` (each or none) and the project tag (see Project in [[kanban/kanban|Kanban]]).

## Step 2 — Propose where it lands

- The task lands in \`kanban/<project>/backlog/\`, unassigned, by default.
- With \`SPRINT\` naming a planned sprint, it lands in \`backlog/\` with \`sprint\` set to it.
- With \`SPRINT\` naming the active sprint, it lands in \`kanban/<project>/board/todo/\` with \`sprint\` set to it.
- A \`SPRINT\` that names no sprint, or a closed one, is asked about again. An \`EPIC\` that names no open epic is asked about again.

Show the user what the approval names: the task's title, priority, folder, sprint and epic, plus its blockers, related tasks and target when given. Get a clear yes.

## Step 3 — Write the task

- [ ] **Generate the slug** as the kanban index describes. If a task with that slug already exists anywhere under \`kanban/<project>/\`, append \`-2\` (or increment) until it is unique.
- [ ] **Find the project note.** List or search \`projects/\` for the note of the project this tag belongs to (for example tag \`myproject\` → \`projects/my-app\`). If exactly one note clearly matches, use it as \`<project-note>\` with its usual display name. If none or several match, omit the \`Related:\` line and report \`PROJECT_NOTE: none\`.
- [ ] **Write the task** at \`<folder from Step 2>/<slug>.md\`:

  \`\`\`markdown
  ---
  project: <project tag>
  priority: <priority>
  type: <type in lower case — omit this line if none>
  sprint: <sprint name — omit this line if none>
  epic: <epic slug — omit this line if none>
  blocked-by: [<slug>, ...] — omit this line if none
  related: [<slug>, ...] — omit this line if none
  target: <YYYY-MM-DD — omit this line if none>
  created: <YYYY-MM-DDTHH:MM:SS>
  updated: <YYYY-MM-DDTHH:MM:SS>
  ---

  # <Title>

  Related: [[projects/<project-note>|<display-name>]]

  <Description if provided. Otherwise omit this line.>
  \`\`\`

- [ ] **Report in this format:**

  \`\`\`
  CREATED:
  SLUG: <slug>
  PATH: <brain-relative path>
  PRIORITY: <priority>
  FOLDER: <backlog or board/todo>
  SPRINT: <sprint name or "none">
  EPIC: <epic slug or "none">
  PROJECT: <project tag>
  PROJECT_NOTE: <projects/<project-note> or "none">
  \`\`\`

## Step 4 — Confirm

Tell the user: task created as \`<SLUG>\` (priority \`<PRIORITY>\`) in \`<FOLDER>\`, sprint \`<SPRINT>\`. One line.
`;
