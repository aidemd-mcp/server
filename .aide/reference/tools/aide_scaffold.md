---
name: aide_scaffold
description: Creates an AIDE working file from its template, holding whatever frontmatter is passed, under its canonical name and never over an existing file.
---

# aide_scaffold

The single way to create an AIDE file. It owns the naming rules, so agents never pick a file name themselves.

## When to call it

Whenever a new spec, research file, plan, todo list or the session record is needed.

## Parameters

| Name | Required | Meaning |
|---|---|---|
| `directory` | Yes | The folder to create the file in. For the project root intent spec, pass `.aide` or `.`. |
| `type` | Yes | `intent`, `research`, `both` (a research and intent pair), `plan`, `todo` or `session`. |
| `scope` | No | The module path. Intent specs. |
| `description` | No | One-line purpose. Intent specs and todo lists. |
| `intent` | No | What the module or plan is for. Intent specs and plans. |
| `outcomes` | No | `desired` and `undesired`, each a list of strings, either one alone is fine. Intent specs. |

A field left out stays the template's placeholder. A field the file's format does not have is not written: research files and the session record take none, and `both` puts the fields in the intent spec.

## Naming rules it applies

- An intent spec is `.aide`, or `intent.aide` when a `research.aide` sits beside it. Creating a `research.aide` renames an existing `.aide` to `intent.aide`.
- The project root intent spec is always `.aide/intent.aide`. An old bare `.aide/.aide` with no `intent.aide` beside it is renamed, content kept.
- The session record is always `.aide/session.aide`, whatever directory is passed.
- A plan is refused unless the folder holds an approved intent spec. A spec recording no approval counts as approved; one that is `proposed`, or whose approval cannot be read, does not, and neither does a `research.aide` alone. Nothing is created.

## What it returns

One line per action: created, renamed, skipped or refused, naming the file. A refusal is returned as an error.

## Guarantees

- It never overwrites. A file that already exists, filled or empty, is reported as skipped. Remove it first with `aide_cleanup` to replace it.
- New files start at their starting value: an intent spec with `alignment: unreviewed` and `approval: proposed`, a plan or todo list with `status: proposed`. These are always set by the tool, whatever is passed.
- Values read back exactly as passed, including quotes, colons, hash signs, line breaks and non-ASCII text.
