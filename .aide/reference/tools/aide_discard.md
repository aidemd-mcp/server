---
name: aide_discard
description: Lists, then on confirmation removes a planned module folder the user turned down, refusing unless it holds nothing but proposed intent specs at any depth.
---

# aide_discard

Cancels a planned module. A proposed structure is created on disk so the user can look at it before approving it; this tool takes back what they turn down.

## When to call it

When the user turns down a proposed module folder. To remove a module's closed plan, brief and todo files, use `aide_cleanup`, which never removes a spec.

## Parameters

| Name | Required | Meaning |
|---|---|---|
| `path` | Yes | The proposed module folder to remove, relative to the project root. |
| `confirm` | No | The confirm code a listing returned. Omit it to list; pass it only after the user approved that listing. |

## What it returns

- **Without `confirm`:** every intent spec and folder it would remove, ending with the confirm code. Nothing is removed.
- **With `confirm`:** exactly what it removed, which is exactly what was listed.
- **A refusal,** as an error naming every cause, with nothing removed.

## What it refuses

- A folder that holds anything but intent specs, at any depth: a plan, brief, todo or research file at any status, Markdown, code, a hidden file or folder, a build or dependency folder, a link, or anything that cannot be read.
- Any spec in it that is approved, records no approval (which counts as approved) or has an approval that cannot be read.
- A folder with no intent spec of its own, the project root, or the `.aide` folder.
- A confirm code that no longer matches what is on disk. List it again.

To clear a plan, brief or todo list first, set it to `abandoned` with `aide_frontmatter` unless it is already completed or abandoned, then call `aide_cleanup`.

## Guarantees

- One file that is not a proposed intent spec, anywhere beneath the folder, stops the removal of everything.
- Only listed files are removed, by name. It never deletes recursively, so a file that appears late is never lost.
- A removal that fails partway puts everything back, and the report names anything it could not.
- It never changes a value to make a removal possible.
- Removal cannot be undone by this tool.
