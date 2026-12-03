---
name: aide-research
description: >
  Research phase of the AIDE pipeline, run by the aide-domain-expert agent: fills the brain with durable domain knowledge filed by domain. Use only when the spec writer signals research is needed and the orchestrator delegates it.
user-invocable: false
---

# aide-research — Research Phase (Optional)

> **Agent:** This skill is executed by the `aide-domain-expert` agent.

Fill the brain with durable domain knowledge the synthesizer can later draw from. Run this phase only when the module requires domain expertise the team does not already have — skip it when the domain is already understood.

## Checklist

- [ ] Confirm research is actually needed. If the user or the brain already has the domain knowledge, stop and go directly to `aide-synthesize`
- [ ] Identify the domain being researched — name it specifically enough that the brain can file the output under a stable topic
- [ ] Check the brain first for existing research on the topic. If coverage is already sufficient, stop — do not re-fetch what the brain already holds
- [ ] Gather sources: existing brain entries, transcripts, external articles, web search, MCP memory stores
- [ ] Synthesize findings and persist them to the brain **filed by domain** (e.g., `research/email-marketing/`, `research/local-seo/`), not by project. Domain knowledge is reusable across projects
- [ ] If no external brain is available, write findings to a co-located `research.aide` file next to the intent spec as a fallback. This is not ideal — recommend enabling an external memory store
- [ ] Each persisted entry should include:
  - Sources with ratings and dates
  - Data points with attribution
  - Patterns observed across sources
  - Conflicts resolved (where sources disagreed, which direction chosen and why)
- [ ] Stop when coverage is sufficient for the synthesizer to fill the `.aide` body sections, not when all sources are exhausted
- [ ] Hand off to the next phase the orchestrator routed: `aide-synthesize` when the feature is a pipeline (the strategist reads your research alongside the pipeline description), otherwise `aide-plan`
