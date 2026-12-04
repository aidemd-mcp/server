/**
 * The telemetry notice, shared verbatim by the observer page, init output and
 * `aidemd-mcp telemetry status` so every surface tells the user the same thing.
 */
const noticeText =
  "AIDEMD sends one usage ping a day: counts of sessions, pipeline phases and how long they took, QA results and AIDE tool calls, plus your AIDEMD, Node and OS versions and a random id we can't trace back to you. Never paths, project or task names, prompts, code or error text. Nothing has been sent yet. Turn it off: `aidemd-mcp telemetry off` or AIDEMD_TELEMETRY_DISABLED=1 (DO_NOT_TRACK=1 works too). See exactly what would be sent: `aidemd-mcp telemetry status`.";

export default noticeText;
