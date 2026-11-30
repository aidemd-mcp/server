---
name: kanban
description: >
  Work the project's kanban board kept in the brain: create, work, manage,
  move, complete, stash and review tasks, plan, start and close sprints, rank
  the roadmap, and create or edit epics. Trigger when the user says "/kanban",
  "add a task", "create a task", "what should I work on", "move that task",
  "show the board", "stash context", "review the task", "plan the sprint",
  "start the sprint", "close the sprint", "rank", "reorder the roadmap",
  "create an epic", or otherwise asks to track, pick up, move, plan or finish
  a piece of project work on the board.
---

# /kanban — Kanban Board

The tasks live in the brain, one folder per project — the folders are the board. The board columns hold only the active sprint's tasks; every other task waits in the backlog, grouped by the sprint it is planned for, and tasks finished in a closed sprint move to the archive. Each task is exactly one record; sprint records, epic records and the roadmap only link to tasks. The `kanban-maintainer` agent does every read and write of the tasks: it reads the kanban rules and the operation guides from the brain itself and reports back compactly. You talk to the user and decide; it finds and changes. If the agent isn't available, say so and stop — never edit the board another way.

Arguments name the operation and its input, e.g. `/kanban create "..."`. If no operation is given, ask the user which one.

- **Project tag.** Every request to the agent carries the project's tag. Look for it first in the project's instructions file (`CLAUDE.md`, `AGENTS.md` or your framework's equivalent), on a line reading `Kanban project tag: <tag>`. If there is no such line, ask the user which project the work is for, then add that line to the instructions file yourself and tell the user you recorded it, so no later session asks again. Never guess the tag.
- **Old layout.** If the agent answers `OLD LAYOUT`, the project's board has no sprints yet. Stop before any operation, tell the user the board is on the old layout and that `/aide:upgrade` moves it to sprints, and offer nothing else on that board. Never migrate it yourself, never describe the migration steps, and never create sprint, epic or roadmap records outside the operations below.
- **Finding tasks.** Never list or search the project's tasks yourself. Ask the agent to LIST or FIND tasks: it reports each task's folder, sprint, epic, slug, priority, title, a short excerpt and its path. A single task is small — read it in full from that path whenever you need more than the excerpt.
- **Approve, then apply.** Before any change except a stash, show the user exactly what will change and get a clear yes. Every proposal names, for each task it touches, where the task lands: its folder or column, its sprint, its epic and its roadmap position. A ranking that puts a task above one of its blockers is asked by name — "`<task>` above its blocker `<blocker>`" — and applied only on a yes to that exact exception. Ask for anything missing first: a create needs a title and a priority (`p0` critical, `p1` high, `p2` low, `p3` lowest); a move needs a target (Todo, In Progress, In Review, Done or Backlog). Then send the agent an APPLY naming each change by slug, and tell the user what it reports.
- **create** — a new task lands in the backlog, in no sprint, unless the user names a sprint (a planned one keeps it in the backlog; the active one puts it in Todo). Approve, then APPLY.
- **move, complete** — approve, then APPLY. They act on the task this session is working on; name it by slug, and ask if it isn't clear. Complete goes to In Review, or to Done when the user asks. A move between the backlog and the board changes the task's sprint; name the sprint it joins or leaves.
- **manage** — have the agent LIST the active sprint's board and the backlog and CHECK the cleanup rules, show both to the user, ask what to move and which cleanup items to apply, approve, then APPLY.
- **plan sprint, start sprint, close sprint, rank, epic** — read the kanban index `kanban/kanban.md` from the brain, then only the guide it links for the operation, and follow it, with every change approved as above and applied through the agent. At most one sprint is active: a start is refused while another sprint is active. A close asks once where unfinished tasks go — the next planned sprint or the backlog.
- **stash** — write the content yourself from the conversation, since only you have it: changes made, decisions and why, open questions, remaining work, gotchas. APPLY it into the session's task without asking first — a stash only appends a record of the session and moves or creates nothing. The agent formats and appends it; tell the user it was stashed.
- **work and review** — these plan, implement, test and fix, not just board work. Read the kanban index `kanban/kanban.md` from the brain, then only the guide it links for the operation, and follow it step by step. Every board or task change inside it still goes to the agent, approved as above (stashes excepted).
