/**
 * Seed text for the kanban index at `kanban/kanban.md`, carried by the
 * template's `kanban-index` contract section.
 *
 * Obsidian-specific by design: wiki links, the `Related:` line, the
 * `mcp__brain__*` tool table. Folders are the board — one folder per project,
 * holding `board/` with the active sprint's columns, and the backlog and the archive beside it —
 * so there is no board file to read or rewrite. It holds only the rules shared
 * by every operation (Projects and Folders, Tasks, Sprints, Epics, Roadmap,
 * Project, Listing Tasks, Cleanup Rules, Reaching the Tasks) plus an Operations list linking
 * the eleven per-operation guides under `kanban/guide/`.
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

How to work the project's kanban tasks: create, work, manage, move, complete, stash and review a task, plan, rename, start and close a sprint, and create or edit an epic. Read this page first: Projects and Folders, Tasks, Sprints, Epics, Roadmap, Project, Listing Tasks, Cleanup Rules and Reaching the Tasks apply to every operation. Then read only the guide for the operation the user asked for, listed under Operations, and follow it step by step without skipping a gate.

Operations take their inputs from the user's request (a title, a priority, a task slug, a column, a sprint name, or a flag such as \`--sprint\` or \`--done\`). A flag may also be stated in words.

## Operations

- [[kanban/guide/create|Create]] — create a new task, in the backlog unless a sprint is named.
- [[kanban/guide/work|Work]] — pick the next task, plan it, implement it, test it and review it, behind approval gates.
- [[kanban/guide/manage|Manage]] — view the active sprint's board and the backlog, apply the cleanup rules, and move tasks.
- [[kanban/guide/move|Move]] — move the current session's task to a named board column or to the backlog.
- [[kanban/guide/complete|Complete]] — move the current session's task to In Review, or to Done with \`--done\`.
- [[kanban/guide/stash|Stash]] — save the session's context into the current task.
- [[kanban/guide/review|Review]] — review the current task's changes and, when asked, run the fix cycle.
- [[kanban/guide/plan-sprint|Plan Sprint]] — create or change a planned sprint and choose its tasks from the backlog, or rename any sprint.
- [[kanban/guide/start-sprint|Start Sprint]] — make a planned sprint the active one and move its tasks onto the board.
- [[kanban/guide/close-sprint|Close Sprint]] — end the active sprint: unfinished tasks go back to the backlog, for a sprint you name or unassigned, and Done tasks to the archive.
- [[kanban/guide/epic|Epic]] — create or edit an epic, choose its tasks, or mark it done.

## Projects and Folders

- Folders are the board. There is no board file.
- Each project has its own folder, \`kanban/<project>/\`, named by the project tag. Inside it:
  - \`board/\`: the active sprint's tasks and nothing else, in four column folders, in this order: Todo \`board/todo/\`, In Progress \`board/in-progress/\`, In Review \`board/in-review/\`, Done \`board/done/\`;
  - \`backlog/\`: every task not started yet, planned for a sprint when its \`sprint\` field is set, unassigned otherwise;
  - \`archive/\`: every task finished in a closed sprint;
  - \`sprints/<name>.md\` and \`epics/<slug>.md\` (see Sprints and Epics).
- \`backlog/\` and \`archive/\` hold only task notes, one \`<slug>.md\` per task. Never write a note there that lists tasks. \`board/\` holds only its four column folders.
- A project folder may lack \`board/\`, a column folder under it, \`backlog/\`, \`sprints/\`, \`epics/\` or \`archive/\`: a missing \`board/\` is an empty board, a missing column is empty, and for the others a missing one means none yet. Treat it as empty without listing it, and create it with the first note written or moved there.
- A task's folder is its state. Moving a task means moving its file to the target folder and updating its \`updated\` field, and its \`sprint\` field when the move changes its sprint.
- To see a project's tasks, follow Listing Tasks.
- **Approvals name where each task lands.** Every create, move, complete, plan, start, close and epic change names, for each task it touches, its folder or column, its sprint and its epic; a close that creates a sprint also names that sprint's name, goal and dates. A task may go straight into the active sprint when the approval names it.

## Tasks

- Each task is one markdown file at \`kanban/<project>/<folder>/<slug>.md\`, where \`<folder>\` is \`board/<column folder>\`, \`backlog\` or \`archive\`.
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
- \`blocks\` is never written. A task blocks every task whose \`blocked-by\` names it. \`blocked-by\` and \`related\` name tasks of the same project. A task has no field for its order.
- Body: \`# <Title>\`, a blank line, then a \`Related: [[projects/<project-note>|<display-name>]]\` line linking the project's note under \`projects/\`, then the description if there is one. The \`Related:\` line may add further links to related tasks, separated by \` · \` (for example \`Related: [[projects/my-app|My App]] · [[add-email-validation]]\`). The project note name is not always the project tag (tag \`myproject\` links \`[[projects/my-app|My App]]\`), so look the note up under \`projects/\` rather than deriving it from the tag.
- A task's title is its \`# \` heading.
- Titles are short: at most about 100 characters. The detail goes in the description, not the title.
- Later sections (Stash, Review, Revisions and so on) are appended to the task and never overwrite earlier entries.
- Priorities: \`p0\` is critical or blocking, \`p1\` is high (do soon), \`p2\` is low (nice to have), \`p3\` is lowest (cleanup, someday). A task with no priority is treated as \`p2\`. The priority is also called the severity.
- Any operation that changes a task updates its \`updated\` field to the current datetime. \`created\` is never changed.

## Sprints

- A sprint is one note, \`kanban/<project>/sprints/<name>.md\`. Frontmatter: \`goal\`, \`start\` and \`end\` (both \`YYYY-MM-DD\`, set per sprint), and \`status\`: \`planned\`, \`active\` or \`closed\`. Body: \`# <name>\` and nothing else.
- The name is one lower-case segment of letters, digits and hyphens that says what the sprint is for, for example \`first-release\`. It fits the group's goal, not one of its tasks. It is never a date or a running number: the note already records the dates. The user chooses the name; ask for it, and base any suggestion on the sprint's goal. Planned sprints are ordered by \`start\`, then by name.
  - Good names, each with its goal and the related tasks it combines:
    - Customers can start using the product: \`first-release\` (sign-up, billing, help pages, live deployment)
    - Customers manage their account without support: \`self-service-accounts\` (password reset, change email, two-step login, delete account)
    - Buying takes fewer steps: \`quicker-checkout\` (one-page checkout, guest checkout, saved cards, address lookup)
    - A company can work from one account: \`team-accounts\` (invites, roles, shared billing, member list)
    - People find what they search for: \`better-search\` (typo handling, filters, result order, helpful empty results)
    - Every page works on a phone: \`mobile-ready\` (menu, forms, tables, touch targets)
    - The team can recover from an outage: \`outage-recovery\` (backups, alerts, restore drill, status page)
    - New users reach their first result unaided: \`new-user-onboarding\` (welcome tour, sample data, setup checklist, follow-up emails)
  - Names to avoid:
    - \`password-reset\` and \`one-page-checkout\`: each is one task, not a sprint.
    - \`2026-12-s1\` and \`december\`: they repeat the dates.
    - \`sprint-4\`: a number says nothing about the work.
    - \`p1-tasks\`: it groups by priority, not a goal.
    - \`misc-fixes\` and \`cleanup\`: no single result, so anything fits.
    - \`login-and-billing\`: two goals joined by "and", so two sprints.
- At most one sprint is \`active\`. Its tasks are the ones in the board columns.
- To find the active sprint, list \`kanban/<project>/sprints/\` (none yet if the folder is missing) and read each note's \`status\`. When none is \`active\`, there is no active sprint.
- A task belongs to a sprint through its own \`sprint\` field, never through anything in the sprint note. A sprint's tasks are worked by priority.
- A sprint's name is its note's file name. A task naming a sprint that has no note is usually what a rename cut off halfway leaves behind: say so, and offer to finish it as Rename a sprint in [[kanban/guide/plan-sprint|Plan Sprint]] says.

**Grouping tasks.** A sprint's goal decides which tasks belong to it:

1. **A sprint combines related tasks.** Several tasks together reach its goal. If one task reaches it alone, that goal is just the task: put it in a sprint with related tasks, or split it if it is too big.
2. **One goal per sprint.** The goal is one sentence naming one result. If it needs "and" to join unrelated results, split the sprint.
3. **A task belongs only if the goal isn't met without it,** or if it changes the same part and is cheaper to do together. Priority alone isn't a reason.
4. **Keep dependencies in order.** A blocker goes in the same sprint or an earlier one.
5. **Epics group long-running work.** A large feature is an epic split across several sprints.
6. **Leave the rest in Backlog.** Parked, undecided or externally blocked tasks wait, and no sprint is filled just to use the time.
7. **The agent proposes groups** with one reason per task. The user chooses, and the agent names any task that doesn't fit.

## Epics

- An epic is one note, \`kanban/<project>/epics/<slug>.md\`, its slug made like a task's. Frontmatter: \`title\`, \`goal\`, optional \`target\` (\`YYYY-MM-DD\`), and \`status\`: \`open\` or \`done\`. Body: \`# <title>\` and nothing else.
- A task belongs to an epic through its own \`epic\` field. Done and archived tasks still count in their epic.
- No done count is written anywhere. Whoever shows an epic counts its tasks.

## Roadmap

The roadmap is not a note and nothing writes it. Whoever shows it works it out each time: epics by their earliest sprint, sprints by \`start\`, a sprint's tasks by priority, and every date from a sprint note. Planning a task is setting its \`sprint\`; re-planning is changing a sprint's dates.

**One home per fact.** A task's state comes from its folder, its sprint and epic from its own fields, and a sprint's or epic's goal, dates and status from its own note. No note lists tasks.

## Project

Every operation works inside one project's folder.

If the project tag is not already known in this session, ask the user which project the work is for and use the answer. Never guess it. Once known, reuse it for the rest of the session and pass it explicitly to every agent that needs it.

## Listing Tasks

- Open tasks are those in the column folders other than \`board/done/\` and those in \`backlog/\`.
- A project's tasks can be anywhere in the four column folders under \`board/\`, in \`backlog/\` and in \`archive/\`, and nowhere else.
- A listing shows each task once, in this order: the board columns Todo, In Progress, In Review and Done, holding only the active sprint's tasks and nothing when no sprint is active; then the backlog groups: the active sprint's tasks still in \`backlog/\`, each planned sprint by \`start\` then name, any other sprint's tasks by name, and the unassigned rest.
- The observer's Backlog is a different view and shows every task of the project, the active sprint's board tasks included. A listing gives each of those once, under its column.
- Unless the user asks for them, Done tasks (\`board/done/\`) are given as a count and archived tasks are left out.
- A task in a column folder under \`board/\` that is not the active sprint's is listed in its backlog group with its folder named, and is still an \`outside-sprint\` finding.
- Sort the columns by priority, then newest \`updated\`; sort each backlog group by newest \`created\`.

## Cleanup Rules

Manage checks these and reports what it finds. Each one only flags or offers; nothing changes without the user's approval.

- **Long title.** Short name \`long-title\`. A title longer than about 100 characters: offer a shorter title and move the rest into the description. The fix rewrites the \`# \` heading and puts the removed detail at the top of the description.
- **Stale In Review.** Short name \`stale-review\`. A task in \`board/in-review/\` whose \`updated\` is more than 14 days old: offer to complete it to Done.
- **Wrong or missing project.** Short name \`project-field\`. A task whose \`project\` field is missing or does not match the folder it sits in: offer to fix the field or move the task. The fix sets the field to the folder's project or moves the task to the project folder its field names, as the user chose.
- **Two active sprints.** Short name \`two-active-sprints\`. More than one sprint note with \`status: active\`: a start or close did not finish. Offer to finish it.
- **Task outside the active sprint.** Short name \`outside-sprint\`. A task in a board column whose \`sprint\` is not the active sprint: offer to set its \`sprint\` or move it to the backlog.

Every fix updates the task's \`updated\` field.

## Reaching the Tasks

Read and write tasks only with the brain read and write tools available in this session. Never assume a storage backend, and never bypass those tools: no native file reads or writes, no shell listing, no direct editing of files on disk.

In this brain the tools are the \`brain\` MCP server's \`mcp__brain__*\` tools. Every operation needs only these capabilities from them:

| Capability | Brain tool | Used for |
| ---------- | ---------- | -------- |
| list a folder | \`mcp__brain__list_directory\` | a project's folders, the column folders under \`board/\`, \`sprints/\` and \`epics/\`, the projects under \`kanban/\` |
| read a file by its brain-relative path | \`mcp__brain__read_note\` (or \`mcp__brain__read_multiple_notes\`) | a task, a sprint or epic note |
| read and update frontmatter | \`mcp__brain__get_frontmatter\`, \`mcp__brain__update_frontmatter\` | a task's priority, \`updated\`, \`sessions\`, \`sprint\`, \`epic\`; a sprint's or epic's \`status\` |
| write a file (overwrite) | \`mcp__brain__write_note\` (mode \`overwrite\`) | creating or rewriting a task, sprint or epic note |
| append to a file | \`mcp__brain__write_note\` (mode \`append\`) or \`mcp__brain__patch_note\` | adding a Stash, Review or Revisions entry to a task |
| move a file | \`mcp__brain__move_note\` | moving a task to another folder, renaming a sprint note |
| search | \`mcp__brain__search_notes\` | domain context, the project note under \`projects/\` |

After a change, confirm it landed: list every folder it touched and read again every note it changed.

All paths are brain-relative. If the brain tools are not available in this session, stop and tell the user. Do not improvise with another route to the files.
`;
