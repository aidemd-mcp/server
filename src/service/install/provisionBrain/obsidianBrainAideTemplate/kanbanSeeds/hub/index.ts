/**
 * Seed text for the kanban index at `kanban/kanban.md`, carried by the
 * template's `kanban-index` contract section.
 *
 * Obsidian-specific by design: wiki links, the `Related:` line, the
 * `mcp__brain__*` tool table. Folders are the board — one folder per project,
 * the active sprint's board columns, the backlog and the archive inside it —
 * so there is no board file to read or rewrite. It holds only the rules shared
 * by every operation (Projects and Folders, Tasks, Sprints, Epics, Roadmap,
 * Project, Cleanup Rules, Reaching the Tasks) plus an Operations list linking
 * the twelve per-operation guides under `kanban/guide/`.
 *
 * The text lands in the brain exactly as written here (ending in one newline);
 * the config seeding step splits the frontmatter from the body when writing.
 */
export default `---
tags:
  - tasks
  - workflow
  - hub
---
# Kanban

How to work the project's kanban tasks: create, work, manage, move, complete, stash and review a task, plan, start and close a sprint, rank the roadmap, and create or edit an epic. Read this page first: Projects and Folders, Tasks, Sprints, Epics, Roadmap, Project, Cleanup Rules and Reaching the Tasks apply to every operation. Then read only the guide for the operation the user asked for, listed under Operations, and follow it step by step without skipping a gate.

Operations take their inputs from the user's request (a title, a priority, a task slug, a column, a sprint name, or a flag such as \`--sprint\` or \`--done\`). A flag may also be stated in words.

## Operations

- [[kanban/guide/create|Create]] — create a new task, in the backlog unless a sprint is named.
- [[kanban/guide/work|Work]] — pick the next task, plan it, implement it, test it and review it, behind approval gates.
- [[kanban/guide/manage|Manage]] — view the active sprint's board and the backlog, apply the cleanup rules, and move tasks.
- [[kanban/guide/move|Move]] — move the current session's task to a named board column or to the backlog.
- [[kanban/guide/complete|Complete]] — move the current session's task to In Review, or to Done with \`--done\`.
- [[kanban/guide/stash|Stash]] — save the session's context into the current task.
- [[kanban/guide/review|Review]] — review the current task's changes and, when asked, run the fix cycle.
- [[kanban/guide/plan-sprint|Plan Sprint]] — create or change a planned sprint and choose its tasks from the backlog.
- [[kanban/guide/start-sprint|Start Sprint]] — make a planned sprint the active one and move its tasks onto the board.
- [[kanban/guide/close-sprint|Close Sprint]] — end the active sprint: unfinished tasks go back to the backlog, Done tasks to the archive.
- [[kanban/guide/rank|Rank]] — reorder the epics, the tasks of one epic, or the unplanned tasks in the roadmap.
- [[kanban/guide/epic|Epic]] — create or edit an epic, choose its tasks, or mark it done.

## Projects and Folders

- Folders are the board. There is no board file.
- Each project has its own folder, \`kanban/<project>/\`, named by the project tag. Inside it:
  - the board columns, holding only the active sprint's tasks, in this order: Todo \`todo/\`, In Progress \`in-progress/\`, In Review \`in-review/\`, Done \`done/\`;
  - \`backlog/\`: every task not started yet, planned for a sprint when its \`sprint\` field is set, unassigned otherwise;
  - \`archive/\`: every task finished in a closed sprint;
  - \`sprints/<name>.md\`, \`epics/<slug>.md\` and \`roadmap.md\` (see Sprints, Epics and Roadmap).
- \`backlog/\` and \`archive/\` hold only task notes, one \`<slug>.md\` per task. Never write a note there that lists tasks.
- A task's folder is its state. Moving a task means moving its file to the target folder and updating its \`updated\` field, plus the sprint, epic and roadmap links the move changes.
- To see a project's tasks, list its board columns, \`backlog/\` and, when needed, \`archive/\`, and read each task's frontmatter and title.
- **Old layout.** Before any operation, list \`kanban/<project>/\`. If it has no \`sprints/\` folder, the board is on the old layout: stop, tell the user the board is on the old layout and that \`/aide:upgrade\` moves it to sprints, and do nothing else on that board.
- **Approvals name where each task lands.** Every create, move, complete, plan, start, close, rank and epic change names, for each task it touches, its folder or column, its sprint, its epic and its roadmap position. A task may go straight into the active sprint when the approval names it.

## Tasks

- Each task is one markdown file at \`kanban/<project>/<folder>/<slug>.md\`.
- The slug is the file name without \`.md\`: the title in lower case, spaces and special characters replaced with hyphens, leading and trailing hyphens stripped, at most 60 characters, unique within the project.
- **Never cut a slug off at the limit.** When the title's slug would run past 60 characters, write a shorter phrase that still says what the task is and ends on a whole word, so whoever picks the task up can read it. "Track playbook conformance per module and suggest where to check" becomes \`track-playbook-conformance-per-module\`, not \`track-playbook-conformance-per-module-and-suggest-where-to-c\`. The title keeps its full wording; only the slug is shortened.
- Frontmatter:
  - \`project\`: the project tag, matching the project folder;
  - \`priority\`: \`p0\`, \`p1\`, \`p2\` or \`p3\`;
  - \`type\`: optional, one lower-case word for the kind of work (\`bug\`, \`deploy\`, \`hardening\`, \`housekeeping\` and so on);
  - \`created\` and \`updated\`: both \`YYYY-MM-DDTHH:MM:SS\`;
  - \`sessions\`: optional, a list of datetimes, one appended each time a work session starts on the task;
  - \`sprint\`: optional, the name of the sprint the task belongs to;
  - \`epic\`: optional, the slug of the epic the task belongs to;
  - \`blocked-by\`: optional, a list of the slugs of tasks that must be done first;
  - \`related\`: optional, a list of the slugs of related tasks;
  - \`target\`: optional, \`YYYY-MM-DD\`, set only when the task has a real deadline.
- \`blocks\` is never written. A task blocks every task whose \`blocked-by\` names it. \`blocked-by\` and \`related\` name tasks of the same project. A task has no rank field: its rank is its place in the roadmap.
- Body: \`# <Title>\`, a blank line, then a \`Related: [[projects/<project-note>|<display-name>]]\` line linking the project's note under \`projects/\`, then the description if there is one. The \`Related:\` line may add further links to related tasks, separated by \` · \` (for example \`Related: [[projects/my-app|My App]] · [[add-email-validation]]\`). The project note name is not always the project tag (tag \`myproject\` links \`[[projects/my-app|My App]]\`), so look the note up under \`projects/\` rather than deriving it from the tag.
- Titles are short: at most about 100 characters. The detail goes in the description, not the title.
- Later sections (Stash, Review, Revisions and so on) are appended to the task and never overwrite earlier entries.
- Priorities: \`p0\` is critical or blocking, \`p1\` is high (do soon), \`p2\` is low (nice to have), \`p3\` is lowest (cleanup, someday). A task with no priority is treated as \`p2\`. The priority is also called the severity.
- Any operation that changes a task updates its \`updated\` field to the current datetime. \`created\` is never changed.

## Sprints

- A sprint is one note, \`kanban/<project>/sprints/<name>.md\`. Frontmatter: \`goal\`, \`start\` and \`end\` (both \`YYYY-MM-DD\`, set per sprint), and \`status\`: \`planned\`, \`active\` or \`closed\`. Body: \`# <name>\`, then a link \`[[<slug>]]\` to each of its tasks, for navigation only.
- The name is one lower-case segment of letters, digits and hyphens, for example \`2026-12-s1\`. Planned sprints are ordered by \`start\`, then by name.
- At most one sprint is \`active\`. Its tasks are the ones in the board columns.
- A task belongs to a sprint through its own \`sprint\` field, never through the sprint note's links.

## Epics

- An epic is one note, \`kanban/<project>/epics/<slug>.md\`, its slug made like a task's. Frontmatter: \`title\`, \`goal\`, optional \`target\` (\`YYYY-MM-DD\`), and \`status\`: \`open\` or \`done\`. Body: \`# <title>\`, then a link \`[[<slug>]]\` to each of its tasks, for navigation only.
- A task belongs to an epic through its own \`epic\` field. Done and archived tasks still count in their epic.
- No done count is written anywhere. Whoever shows an epic counts its tasks.

## Roadmap

- The roadmap is one note, \`kanban/<project>/roadmap.md\`: the work order.
- One heading per open epic, in rank order: \`## [[kanban/<project>/epics/<slug>|<Title>]]\`, each followed by a numbered list \`1. [[<slug>]]\` of its tasks in rank order. Last comes a \`## Unplanned\` heading listing the tasks with no epic the same way.
- Position is rank. A ranking change rewrites the whole list it changes.
- Done and archived tasks stay listed until their epic is marked done; the epic's section is then removed.
- A blocked task is listed after its blockers in the same list, unless the user confirmed that exact exception by name: \`<task>\` above its blocker \`<blocker>\`.

**One home per fact.** A task's state comes from its folder, its sprint and epic from its own fields, its rank from \`roadmap.md\`, and a sprint's or epic's goal, dates and status from its own note. The links in sprint and epic notes only help navigation. Every approved change that moves or retags a task rewrites, in that same change, the sprint, epic and roadmap links it affects.

## Project

Every operation works inside one project's folder.

If the project tag is not already known in this session, ask the user which project the work is for and use the answer. Never guess it. Once known, reuse it for the rest of the session and pass it explicitly to every agent that needs it.

## Cleanup Rules

Manage checks these and reports what it finds. Each one only flags or offers; nothing changes without the user's approval.

- **Long title.** A title longer than about 100 characters: offer a shorter title and move the rest into the description.
- **Stale In Review.** A task in \`in-review/\` whose \`updated\` is more than 14 days old: offer to complete it to Done.
- **Wrong or missing project.** A task whose \`project\` field is missing or does not match the folder it sits in: offer to fix the field or move the task.
- **Two active sprints.** More than one sprint note with \`status: active\`: a start or close did not finish. Offer to finish it.
- **Task outside the active sprint.** A task in a board column whose \`sprint\` is not the active sprint: offer to set its \`sprint\` or move it to the backlog.
- **Link to a missing task.** A sprint, epic or roadmap link that names no task note: offer to drop the link.
- **Unranked task.** A task with an \`epic\` that is missing from the roadmap: offer to rank it last in its epic.

## Reaching the Tasks

Read and write tasks only with the brain read and write tools available in this session. Never assume a storage backend, and never bypass those tools: no native file reads or writes, no shell listing, no direct editing of files on disk.

In this brain the tools are the \`brain\` MCP server's \`mcp__brain__*\` tools. Every operation needs only these capabilities from them:

| Capability | Brain tool | Used for |
| ---------- | ---------- | -------- |
| list a folder | \`mcp__brain__list_directory\` | a project's folders, \`sprints/\` and \`epics/\`, the projects under \`kanban/\` |
| read a file by its brain-relative path | \`mcp__brain__read_note\` (or \`mcp__brain__read_multiple_notes\`) | a task, a sprint or epic note, \`roadmap.md\` |
| read and update frontmatter | \`mcp__brain__get_frontmatter\`, \`mcp__brain__update_frontmatter\` | a task's priority, \`updated\`, \`sessions\`, \`sprint\`, \`epic\`; a sprint's or epic's \`status\` |
| write a file (overwrite) | \`mcp__brain__write_note\` (mode \`overwrite\`) | creating a task, sprint or epic note; rewriting \`roadmap.md\` or a note's links |
| append to a file | \`mcp__brain__write_note\` (mode \`append\`) or \`mcp__brain__patch_note\` | adding a Stash, Review or Revisions entry to a task |
| move a file | \`mcp__brain__move_note\` | moving a task to another folder |
| search | \`mcp__brain__search_notes\` | domain context, the project note under \`projects/\` |

All paths are brain-relative. If the brain tools are not available in this session, stop and tell the user. Do not improvise with another route to the files.
`;
