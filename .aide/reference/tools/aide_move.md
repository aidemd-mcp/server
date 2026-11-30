---
name: aide_move
description: Previews, then on confirmation moves or renames a planned module folder that holds only intent specs, correcting their scopes and returning them to proposed.
---

# aide_move

Rearranges a planned structure before any of it is built. A plain folder move would leave every spec inside naming the old path and still approved for a place the user never saw; this tool corrects both, and shows the change before making it.

## When to call it

When the user wants a planned module, or a group of them, somewhere else in the tree or under another name. It never moves a built module or work begun on one: moving code is a refactor, with its own plan.

## Parameters

| Name | Required | Meaning |
|---|---|---|
| `from` | Yes | The module folder to move, relative to the project root. |
| `to` | Yes | Where it goes, its new name included, relative to the project root. |
| `confirm` | No | The confirm code a preview returned. Omit it to preview; pass it only after the user approved that preview. |

## What it returns

- **Without `confirm`:** a preview. Every file, every value it would reset, every scope it would rewrite, the scopes it leaves alone and the session-record lines that name the old path. Nothing changes. The preview ends with the confirm code.
- **With `confirm`:** what it moved, with the same details. Every spec that was approved or recorded no approval is now `proposed`, every spec's alignment is `unreviewed`, and scopes equal to or under the old path name the new one.
- **A refusal,** as an error naming every cause, with nothing moved.

## What it refuses

- A folder that holds anything but intent specs, at any depth: a plan, brief, todo or research file at any status, Markdown, code, a hidden file or folder, a build or dependency folder, a link, or anything that cannot be read.
- A spec whose approval cannot be read, or whose values cannot be corrected.
- A folder with no intent spec of its own, the project root, or the `.aide` folder.
- A destination that exists, lies inside the folder, outside the project or in a hidden or build folder, or has no intent spec above it.
- A confirm code that no longer matches what is on disk. Preview again.

To clear a plan, brief or todo list first, set it to `abandoned` with `aide_frontmatter` unless it is already completed or abandoned, then call `aide_cleanup`.

## Guarantees

- Nothing changes without a confirm code from a preview of exactly this state.
- A move either completes or leaves the project as it was. If something could not be put back, the report names it.
- It never raises an approval and never edits the session record.
- It records the finished move for the observer itself, when the session has reported its start. Agents never report one, and a move never fails because the observer could not be told.
