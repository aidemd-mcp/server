---
name: aide_frontmatter
description: Reads or moves a governed frontmatter value, a spec's alignment or approval or a plan, todo or brief's status, leaving every other byte of the file untouched.
---

# aide_frontmatter

The only writer of the lifecycle fields AIDE governs, except that `aide_move` returns a moved spec's approval to `proposed` and its alignment to `unreviewed`. Agents never edit these values by hand.

## When to call it

- To read a file's governed values: pass `path` alone. An intent spec answers with both of its values.
- To record a decision: a spec or plan the user approved, a closed todo list, a spec checked against its ancestors.

## Parameters

| Name | Required | Meaning |
|---|---|---|
| `path` | Yes | The AIDE file, relative to the project root. |
| `field` | No | `alignment` or `approval` for intent specs, `status` for plans, todo lists and briefs. Omit with `value` to read. |
| `value` | No | The new value. Omit with `field` to read. |

## The governed values

| File | Field | Values |
|---|---|---|
| Intent spec | `alignment` | `unreviewed`, `aligned`, `misaligned` |
| Intent spec | `approval` | `proposed`, `approved`. A spec recording none reads as approved. |
| `plan.aide`, `todo.aide`, `brief.aide` | `status` | `proposed`, `approved`, `completed`, `abandoned` |

The session record, research specs and the brain config carry no governed value.

## Guarantees

- Only allowed moves are accepted. A refusal names the allowed next values.
- `completed` is refused while any checkbox is unchecked, and for a brief until its plan is completed.
- A spec is never approved while any spec above it is not approved, and a plan or brief never while its own folder's spec is not.
- Returning a spec to `proposed` changes nothing else: its children keep their own approval.
- The tool never chooses a value; the caller decides.
