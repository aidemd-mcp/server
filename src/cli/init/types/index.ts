/**
 * Status of a single artifact install attempt.
 *
 * - `"created"` — `applySteps` wrote a `would-create` step to disk.
 * - `"exists"` — planner returned `exists` (file bytes match canonical) OR
 *   `writeMcpEntry` returned `exists`. File is already at canonical state;
 *   no write happened. Does NOT surface in the warning.
 * - `"updated"` — `applySteps` wrote a `would-overwrite` step that only appends to
 *   an existing file — today only the hooks category's `.gitignore` line. Every
 *   existing byte is kept. Does NOT surface in the warning.
 * - `"skipped-drift"` — planner returned `would-overwrite` (file exists with
 *   bytes drifted from canonical). The CLI never overwrites, so the step is
 *   not sent to `applySteps`. Surfaces in the warning's skipped list.
 * - `"skipped-missing-canonical"` — planner returned `would-skip` (canonical
 *   read failed). Surfaces in the warning's skipped list with the reason string.
 * - `"skipped-malformed"` — planner returned `would-skip` with `configMalformed`
 *   (an existing config file cannot be parsed). The file is left byte-identical
 *   and never sent to `applySteps`. Surfaces in the warning's skipped list.
 * - `"deferred"` — a planned write held back because its category cannot finish
 *   here (a hooks step that waits for the `aide-upgrade` skill, or for the global install).
 *   The file is untouched and never sent to `applySteps`; the category's follow-up
 *   line in the warning names what to run. Not in `renderWarning`'s skipped list.
 * - `"failed"` — reserved; not produced on the planner path. Kept because
 *   `renderWarning` and the orchestrator already branch on it — removing it
 *   widens the diff unnecessarily.
 */
export type InstallStatus =
    | "created"
    | "exists"
    | "updated"
    | "skipped-drift"
    | "skipped-missing-canonical"
    | "skipped-malformed"
    | "deferred"
    | "failed";

/**
 * Result of installing a single artifact.
 *
 * `displayPath` is the host-relative path used as both the per-file log prefix
 * (e.g. `[created] .claude/agents/aide/aide-architect.md — pipeline agent`) and
 * the warning list entry for skipped or failed artifacts. It always uses forward
 * slashes regardless of platform so that log output and test assertions are stable.
 *
 * `message` is the short reason printed after the `—` separator:
 * - For `created`: a short label, e.g. `"pipeline agent"` or `"canonical aide-spec doc"`.
 * - For `exists`: a reason like `"already present"`.
 * - For `skipped-drift`: a reason like `"drifted from canonical — not overwritten"`.
 * - For `skipped-missing-canonical`: the reason string from the failed canonical read.
 * - For `skipped-malformed`: `"not valid JSON — left unchanged"`.
 * - For `deferred`: why it waits, e.g. `"waits for an AIDE upgrade — hooks category"`.
 * - For `failed`: the error message from the caught exception.
 */
export type InstallResult = {
    status: InstallStatus;
    displayPath: string;
    message: string;
};
