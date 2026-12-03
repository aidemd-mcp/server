---
name: kanban
description: >
  Work the project's kanban board kept in the brain: create, work, manage,
  move, complete, stash and review tasks, plan, rename, start and close sprints,
  and create or edit epics. Trigger when the user says "add a task",
  "create a task", "what should I work on", "move that task", "show the
  board", "stash context", "review the task", "plan the sprint", "rename the
  sprint", "start the sprint", "close the sprint", "create an epic", or
  otherwise asks to track, pick up, move, plan or finish a piece of project
  work on the board.
user-invocable: false
---

# kanban — Kanban Board

The board lives in the brain, and the brain holds its rules: the kanban index says where the board is, what it records, which operations it has and which tools reach it, with a guide for each operation. This skill holds none of that. The `kanban-maintainer` agent does every read and write of the board: it reads the index and the guides itself and reports back compactly. You talk to the user and decide; it finds and changes. If the agent isn't available, say so and stop — never edit the board another way.

The request names the operation and its input, e.g. "create a task: ...". If it names no operation, ask the user which one.

- **The index.** When you need it yourself, use the one the session's or the project's instructions for the brain name; when they name none, it is `kanban/kanban.md` in the brain. Read it, then only the guide for the operation. When you know the brain names another, tell the agent.
- **Project tag.** Every request to the agent carries the project's tag. Look for it first in the project's instructions file (`CLAUDE.md`, `AGENTS.md` or your framework's equivalent), on a line reading `Kanban project tag: <tag>`. If there is no such line, ask the user which project the work is for, then add that line to the instructions file yourself and tell the user you recorded it, so no later session asks again. Never guess the tag.
- **Finding tasks.** Never list or search the project's tasks yourself. Ask the agent to LIST or FIND tasks: it reports each task's place on the board, sprint, epic, slug, priority, title, a short excerpt and its address. Read a single task in full from that address whenever you need more than the excerpt.
- **Approve, then apply.** Before any change except a stash, show the user exactly what will change, for each task it touches, with everything the operation's guide says an approval names, and get a clear yes. Ask for anything the guide needs that is missing. Then send the agent an APPLY naming each change by slug, and tell the user what it reports.
- **create, move, complete, plan sprint (renaming one included), start sprint, close sprint, epic** — read the operation's guide for what to ask, approve, then APPLY. Move and complete act on the task this session is working on; name it by slug, and ask if it isn't clear. An operation the index does not list is not one this board has: say so.
- **manage** — have the agent LIST the board and CHECK the cleanup rules, show both to the user, ask what to move and which cleanup items to apply, approve, then APPLY.
- **stash** — write the content yourself from the conversation, since only you have it: changes made, decisions and why, open questions, remaining work, gotchas. APPLY it into the session's task without asking first — a stash only appends a record of the session and moves or creates nothing. The agent formats and appends it; tell the user it was stashed.
- **work and review** — these plan, implement, test and fix, not just board work. Read the guide for the operation and follow it step by step. Every board or task change inside it still goes to the agent, approved as above (stashes excepted).
