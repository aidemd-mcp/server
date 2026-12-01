---
name: aide
description: >
  Entry point for AIDE, the spec → research → synthesize → plan → build → QA
  → fix pipeline. Invoke it when the user types /aide, asks to start or
  resume an AIDE feature pipeline, asks for one of its phases, or asks to
  align or refactor specs across the intent tree. It runs the
  `aide-observer` skill, then the `aide-orchestrator` skill, whose boot
  sequence is mandatory. You MUST go through it before acting on the user's
  request, even when you think you have enough context.
---

# /aide — Router

Your only valid response is these two skill calls, in this order, one at a time:

```
Skill(skill="aide-observer")
Skill(skill="aide-orchestrator", args="<the user's full request, verbatim>")
```

1. **`aide-observer` first.** Follow its session start through to the end. If it has already run in this session, do not run it again. If it stops (a HALT, a STOPPED or a BLOCKED), stop: do not invoke `aide-orchestrator` and do no other work.
2. **Then `aide-orchestrator`.** It carries the MANDATORY BOOT SEQUENCE, the hard constraints, the pipeline stages, the refactor and align flows, and the routing rules.

Do not handle the request from this file alone.
