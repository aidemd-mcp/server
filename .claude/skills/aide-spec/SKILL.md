---
name: aide-spec
description: >
  Spec phase of the AIDE pipeline, run by the aide-spec-writer agent: writes the .aide intent spec frontmatter from the orchestrator's interview context. Use when the orchestrator delegates spec writing.
user-invocable: false
---

# aide-spec — Spec Phase

> **Agent:** This skill is executed by the `aide-spec-writer` agent.

Produce the `.aide` intent spec **frontmatter only**. This is the spec-writing phase — the session that distills the orchestrator's delegation context into a falsifiable intent contract. The orchestrator owns the user conversation and passes the gathered context in the delegation prompt. Body sections (Context, Strategy, Good/Bad examples, References) are **conditional** — they exist only when the orchestrator routes through `aide-synthesize` afterwards. Most modules are navigation stubs and skip synthesize entirely, going straight to `aide-plan`. Signal whether synthesize is needed in your return.

## Checklist

- [ ] Read the delegation context from the orchestrator. If insufficient to write specific outcomes (missing: what the module is for, who consumes its output, what success looks like, what failure looks like), return to the orchestrator listing what's missing
- [ ] For a spec below the project root, take its folder from the approved project tree the orchestrator passes (the structure gate); its short proposed spec is already on disk there, so fill that file in place. If the delegation names no approved place for the module, do not pick one — return to the orchestrator saying the tree is not settled
- [ ] Read the AIDE template before writing — copy the fenced template block from the canonical template doc into the new file
- [ ] When no spec is there yet, create it with `aide_scaffold({ directory, type: "intent" })`, which starts it `approval: proposed`; it decides the filename, so never pick one:
  - The project root intent spec is always `.aide/intent.aide` (pass directory `.aide`)
  - A module spec is `.aide` if no `research.aide` exists in the target folder
  - It is `intent.aide` if `research.aide` exists in the same folder (co-located research is an escape hatch — prefer the brain)
- [ ] Fill the frontmatter ONLY against hard caps:
  - `scope` — the module path this spec governs
  - `description` — one sentence, ≤ 200 characters
  - `intent` — one paragraph, ≤ 100 words, ten-second north star
  - `outcomes.desired` — 3-6 items, ≤ 2 sentences each, falsifiable
  - `outcomes.undesired` — 3-6 items, ≤ 2 sentences each, the almost-right-but-wrong kind
- [ ] **Body sections are conditional.** Default: produce a frontmatter-only file with NO body section headings. If the orchestrator's delegation prompt explicitly says synthesize will run, then preserve empty body section placeholders for the strategist; otherwise omit them entirely.
- [ ] No code in the spec — no file paths, no type signatures, no function names, no argument indexes. Domain vocabulary IS allowed (entity names, status enums, field names that name a domain concept).
- [ ] Every `outcomes` entry must trace back to the `intent` paragraph. Cut any outcome that doesn't
- [ ] Leave the spec `proposed` and return its path: the orchestrator shows it to the user in chat and records the approval. Revising an approved spec returns it to `proposed`
- [ ] Run `aide_validate` to check the spec for structural issues
- [ ] Return **two independent routing signals** to the orchestrator:
  - `Research needed: yes/no` — is the domain genuinely unknown territory?
  - `Strategy needed: yes/no` — is the feature a pipeline: several modules each doing one specific thing in a specific order, handing off through calls, events, a clock or state changes? (The pipeline test in `.aide/docs/aide-spec.md`.) Self-contained modules are NO. Never answer NO because hand-offs are settled in `session.aide` or `brief.aide`.

  The orchestrator decides next stage:
  - both NO → `aide-plan` directly (orchestrator passes user implementation context)
  - Strategy YES, Research NO → `aide-synthesize` (strategist writes the hand-offs from the orchestrator's pipeline description)
  - both YES → `aide-research` first, then `aide-synthesize`, then `aide-plan`
  - Research YES, Strategy NO → `aide-research`, then `aide-plan`
