#!/usr/bin/env node
import { join } from "node:path";
import path from "node:path";
import writeMcpEntry from "./writeMcpEntry/index.js";
import renderWarning from "./renderWarning/index.js";
import ensureGlobalAide from "./ensureGlobalAide/index.js";
import reportHooks from "./reportHooks/index.js";
import type { InstallResult } from "./types/index.js";
import writeMethodology from "@/service/install/writeMethodology/index.js";
import installMethodologyDocs from "@/service/install/installMethodologyDocs/index.js";
import installAgents from "@/service/install/installAgents/index.js";
import installSkills from "@/service/install/installSkills/index.js";
import installAideTree from "@/service/install/installAideTree/index.js";
import installHooks from "@/service/install/installHooks/index.js";
import installReference from "@/service/install/reference/index.js";
import scaffoldReadme from "@/service/install/scaffoldReadme/index.js";
import applySteps from "@/service/install/applySteps/index.js";
import { planBrainCategory } from "@/service/install/index.js";
import planSessionRecord from "@/service/install/planSessionRecord/index.js";
import scaffold from "@/tools/scaffold/index.js";
import detectFramework from "@/service/install/detectFramework/index.js";
import readVersionsManifest from "@/tools/upgrade/buildVersionsMeta/index.js";
import compareBytes from "@/service/install/shared/compareBytes/index.js";
import aidePackage from "@/service/install/shared/aidePackage/index.js";
import persistOffSwitch from "@/service/telemetry/consent/persistOffSwitch/index.js";
import showTelemetryNotice from "./showTelemetryNotice/index.js";
import type { InitStep, FrameworkConfig, HooksFollowUp } from "@/types/index.js";

/**
 * Registered brain integrations. Today only "obsidian" is valid. Future
 * integrations land their own bundled templates and add their name here.
 *
 * This registry lives at the cli/init argument boundary — validation happens
 * here, before the install service is called. The install service and
 * provisionBrain do not validate integration names; that is cli/init's job.
 */
const BRAIN_INTEGRATIONS = ["obsidian"] as const;

/**
 * Flags whose presence at install time is forbidden. Every flag in this set
 * accepts a backend-specific datum (path, token, URI, vault root) and is
 * replaced by the `aide-brain` config flow inside an agent session.
 */
const FORBIDDEN_BRAIN_FLAGS = [
	"--brain-path",
	"--vault-path",
	"--brain-root",
	"--brain-token",
	"--brain-url",
	"--brain-name",
] as const;

/** The one hooks line of the warning block, naming what to run for the follow-up `reportHooks` returned. */
function describeHooksFollowUp(followUp: HooksFollowUp): string {
	switch (followUp.kind) {
		case "merge":
			return "Claude Code hooks — open Claude Code, run /aide and ask it to upgrade AIDE, then confirm the hooks category: it installs AIDE's hooks for this machine in .claude/settings.local.json, removes AIDE's old entries from .claude/settings.json and adds .claude/settings.local.json to .gitignore where needed.";
		case "malformed":
			return `Claude Code hooks — ${followUp.files.join(" and ")} is not valid JSON, so no hooks were written. Fix it, then open Claude Code, run /aide, ask it to upgrade AIDE and confirm the hooks category.`;
		case "global-install":
			return `Claude Code hooks — the aide server is not installed globally, so no hooks were written. Run ${followUp.installCommand}, then open Claude Code, run /aide, ask it to upgrade AIDE and confirm the hooks category.`;
	}
}

/**
 * Returns the list of deferred-category descriptions to pass to `renderWarning`.
 * Each string is self-contained guidance that names the per-category follow-up
 * surface inline.
 *
 * Brain wiring is always deferred — cli/init scaffolds the bundled `brain.aide`
 * template with YAML null at the unwired slot but never fills it, never derives
 * the brain MCP entry, and never seeds the brain's entry-point artifacts. Those steps
 * belong exclusively to the `aide-brain` config flow on the first `/aide` run.
 *
 * The brain entry MUST name the `aide-brain` config flow as the wiring surface and MUST
 * NOT name `/aide` as the wiring surface. Naming `/aide` for brain wiring violates
 * the spec's undesired outcome "directs the user to a removed slash command" —
 * `/aide` routes to the `aide-brain` config flow; it does not own brain-wiring inline
 * recovery.
 *
 * IDE configuration always defers — cli/init never guesses, defaults, or scans
 * the filesystem for IDE choice. Re-run with `--ide <choice>` to resolve.
 *
 * Claude Code hooks are one unit: the category is written only when every step
 * is a plain create (AIDE's entries into a new `.claude/settings.local.json`)
 * or the `.gitignore` append, and otherwise nothing in it is written and one
 * line names what to run first.
 * `merge`: some step would overwrite a file (an existing local settings file,
 * AIDE's old entries in `.claude/settings.json`), which waits for the
 * consent-gated AIDE upgrade.
 * `malformed`: a settings file cannot be parsed, so the user fixes it first.
 * `global-install`: the aide server is not installed globally, so the hooks have
 * nothing to run.
 *
 * @param followUp - What `reportHooks` says the hooks category still owes, or `null`.
 */
function deferredCategories(followUp: HooksFollowUp | null): readonly string[] {
	return [
		"Brain wiring — open Claude Code and run /aide; on the first run, its brain config flow will fill the unwired slot in .aide/config/brain.aide, derive the brain MCP entry through cli/sync, and seed the brain's entry-point artifacts into your brain.",
		`IDE configuration — re-run: ${aidePackage.command} init --ide <choice>`,
		...(followUp ? [describeHooksFollowUp(followUp)] : []),
	];
}

/**
 * Orchestrates the full cold-start install pipeline:
 *
 * 1. **Brain.aide scaffold** — delegates to the install service's
 *    `planBrainCategory` to obtain the two InitStep records returned by
 *    `provisionBrain`. Applies ONLY the brain.aide-scaffold InitStep via
 *    `applySteps`; the MCP-entry-plan InitStep is deliberately discarded.
 *    cli/init never touches `.aide/config/` directly. The applied step's
 *    status becomes the first element of the per-file log.
 *
 *    `options.brain` selects which bundled template scaffolds (default
 *    `"obsidian"`). No `brainPath` field exists on `options` under any rename.
 *
 * 2. **`writeMcpEntry` runs second** — it is the ONLY abort trigger. If
 *    `.mcp.json` is malformed, this function throws immediately. The top-level
 *    IIFE's catch block converts the throw to a stderr error line and exits 1.
 *
 * 3. **`detectFramework`** resolves canonical Claude paths. The CLI is
 *    Claude-only; passing `"claude"` skips the detection walk.
 *
 * 4. **Planning helpers** collect `InitStep[]`. These planners never write
 *    to disk. `installHooks` plans AIDE's Claude Code hooks as one category
 *    (the local settings file, the shared-file strip, the `.gitignore` line);
 *    `reportHooks` applies it only when every step is a plain create or the
 *    `.gitignore` append (a would-overwrite that only adds a line), and
 *    otherwise holds the whole category back with one upgrade, fix-the-file
 *    or global-install follow-up in the deferred list. `installReference` plans the tool and hook
 *    reference pages under `.aide/reference/`, a category of its own, applied
 *    on would-create like the others.
 *
 * 5. **Partition** by status: `toApply` (`would-create` only — enforces
 *    skip-on-exists), `skipped` (`would-overwrite` | `would-skip`). The hooks
 *    steps are not partitioned here; `reportHooks` decides them as a unit (its
 *    `toApply` may include the `.gitignore` append besides would-create steps)
 *    and its results are logged where the hooks steps sit in the step order.
 *
 * 6. **`applySteps(toApply)`** writes the `would-create` steps and, from the
 *    hooks category, the `.gitignore` append.
 *
 * 7. **Session record** — the install service's `planSessionRecord` step is kept
 *    out of the planned steps and handled on its own. The CLI has no agent to
 *    follow the step's instruction, so when the step is `would-create` it runs
 *    the same `scaffold(cwd, ".", "session")` the instruction names; an
 *    existing record is reported and left alone.
 *
 * 8. **Per-file log** — one `[status] displayPath — message` line per
 *    artifact in original order, with the brain.aide result prepended and the
 *    session record result last.
 *
 * 9. **Warning block** — `renderWarning` receives every `skipped-drift` and
 *    `skipped-missing-canonical` and `skipped-malformed` result, an empty
 *    `failed` array, and the `deferredCategories()` array (brain wiring and IDE,
 *    plus the hooks line when `reportHooks` held the category back).
 *
 * 10. **Telemetry notice** — last, after the per-file log and the warning block,
 *    `showTelemetryNotice` prints the usage-telemetry notice and records it as
 *    shown when this is an interactive run and no notice was shown yet; it never
 *    sends. A failed install never reaches it.
 *
 * **Telemetry off switch first:** `persistOffSwitch` is awaited before anything
 * else, so a `DO_NOT_TRACK` or `AIDEMD_TELEMETRY_DISABLED` seen here is written
 * down before this short-lived process exits. It cannot reject.
 *
 * **Exit-code contract:** returns `0` unconditionally. The only non-zero exit
 * path is the top-level IIFE's `catch` block.
 *
 * **Global install first:** before anything is planned or written,
 * `ensureGlobalAide` installs the aide server globally when the `aide` entry is
 * about to be created and the package is missing. A failed install throws, which
 * propagates to `runInitCli`'s catch (stderr `Error: …`, exit 1) with nothing
 * written.
 *
 * @param cwd - Project root to install artifacts into.
 * @param write - Line-writer injected for testability; defaults to stdout.
 * @param options - Optional. `brain` selects the bundled template (default
 *   `"obsidian"`). No `brainPath` parameter exists on this object under any
 *   rename — the install service accepts only the integration name, not a
 *   backend-specific datum. `interactive` says whether a human reads the
 *   terminal (default `process.stdout.isTTY === true`); the telemetry notice is
 *   shown only when it is true.
 */
export async function runInit(
	cwd: string,
	write: (line: string) => void = (line) => process.stdout.write(line + "\n"),
	options: { brain?: string; interactive?: boolean } = {},
): Promise<number> {
	const integration = options.brain ?? "obsidian";
	const interactive = options.interactive ?? process.stdout.isTTY === true;

	// Step 0a — persist a seen telemetry off switch (brief commitment 24: awaited here).
	await persistOffSwitch();

	// Step 0 — global install: a failure throws before anything is written.
	await ensureGlobalAide(cwd, write);

	// Step 1 — Brain.aide scaffold: delegate to the install service. Obtain both
	// steps provisionBrain returns, apply only the brain.aide-scaffold step (first
	// in fixed order), and discard the MCP-entry-plan step. The MCP entry is owned
	// by cli/sync invoked from the aide-brain config flow after the user has filled the null
	// slot(s) — applying it here would land a null-bearing brain entry that sync
	// refuses at its boundary.
	const brainSteps = await planBrainCategory(cwd, integration);
	const brainAideStep = brainSteps.find((s) => s.category === "brain" && s.name === "Brain config (brain.aide)");
	const brainScaffoldResult: InstallResult = await (async () => {
		if (!brainAideStep) {
			// Defensive: planBrainCategory always returns this step; this branch should
			// never fire in practice. Report as exists so the log isn't confusing.
			return { status: "exists" as const, displayPath: ".aide/config/brain.aide", message: "already present" };
		}
		if (brainAideStep.status === "exists") {
			return { status: "exists" as const, displayPath: ".aide/config/brain.aide", message: "already present" };
		}
		// would-create — apply this single step to disk.
		await applySteps([brainAideStep]);
		return {
			status: "created" as const,
			displayPath: ".aide/config/brain.aide",
			message: `bundled brain template (--brain obsidian default; the last args entry is YAML null until the brain config flow fills it)`,
		};
	})();

	// Step 2 — MCP entry: the only helper that can throw (malformed JSON). Runs
	// AFTER the brain.aide scaffold. If it throws, propagate immediately; the IIFE
	// catch block converts the throw to a stderr error line and exits 1.
	const mcpRaw = await writeMcpEntry(cwd);
	const mcpResult: InstallResult = { ...mcpRaw, displayPath: ".mcp.json" };

	// Step 3 — Resolve framework config. Explicit "claude" skips the detection
	// walk and guarantees the canonical Claude paths without filesystem access.
	const config: FrameworkConfig = await detectFramework(cwd, "claude");

	// Step 4 — Collect planning steps from each helper. These planners never
	// write to disk; they inspect disk state and return InitStep[] with
	// would-create / would-overwrite / would-skip / exists status.
	const methodologyStep = await writeMethodology(join(cwd, config.configPath), config.docHubDir);
	const docSteps = await installMethodologyDocs(join(cwd, config.docHubDir), config.docHubDir);
	const referenceSteps = await installReference({ projectRoot: cwd, docHubDir: config.docHubDir });
	const agentSteps = await installAgents(join(cwd, config.agentDir));
	const skillSteps = await installSkills(join(cwd, config.skillDir));
	const aideTreeSteps = await installAideTree(cwd);
	const hooksSteps = await installHooks({ projectRoot: cwd, framework: config.framework });
	const readmeStep = await scaffoldReadme(cwd);
	const sessionStep = await planSessionRecord(cwd);

	// Inline versions.json step — mirrors how src/tools/init/index.ts builds
	// `versionsStep`: compute the host path, read the manifest, stringify it,
	// compare bytes, and map "would-skip" → "exists".
	const versionsHostPath = join(cwd, path.dirname(config.docHubDir), "versions.json");
	const versionsManifest = readVersionsManifest();
	const versionsJson = JSON.stringify(versionsManifest, null, 2) + "\n";
	const versionsBytesResult = await compareBytes(versionsHostPath, versionsJson);
	const versionsStep: InitStep = {
		name: "versions.json",
		status: versionsBytesResult === "would-skip" ? "exists" : versionsBytesResult,
		category: "methodology",
		filePath: versionsHostPath,
		...(versionsBytesResult !== "would-skip" ? { content: versionsJson } : {}),
	};

	// The hooks category is decided as a unit (all plain creates plus the
	// `.gitignore` append, or nothing written).
	const hooks = reportHooks({ steps: hooksSteps, cwd });

	// Flatten the generic planning steps into ordered lists. Order mirrors the
	// MCP tool's orchestrator: methodology pointer, docs, versions, reference,
	// agents, skills, aide-tree, hooks, readme. The hooks steps sit
	// between the two lists and never enter the partition below.
	const stepsBeforeHooks: InitStep[] = [
		methodologyStep,
		...docSteps,
		versionsStep,
		...referenceSteps,
		...agentSteps,
		...skillSteps,
		...aideTreeSteps,
	];
	const stepsAfterHooks: InitStep[] = [readmeStep];

	// Step 5 — Partition by status. The CLI may only write `would-create` steps
	// (skip-on-exists is the sole safe branch — there is no user to consent to
	// an overwrite). `would-overwrite` and `would-skip` steps are never applied;
	// they surface in the warning instead. The hooks steps skip this partition:
	// reportHooks applies them all or none; its steps may include the
	// `.gitignore` append, a would-overwrite that only adds a line.
	const toApply = [
		...stepsBeforeHooks.filter((s) => s.status === "would-create"),
		...hooks.toApply,
		...stepsAfterHooks.filter((s) => s.status === "would-create"),
	];

	// Step 6 — Apply the would-create steps and the hooks category's `.gitignore`
	// append. applySteps returns the same steps with status flipped to "created"
	// (for writes that succeeded).
	await applySteps(toApply);

	// Step 6b — Session record. The CLI has no agent to follow the step's
	// instruction, so it runs the same scaffold function the instruction names;
	// the placeholder lives only in scaffold. The step stays out of the planned step lists
	// because applySteps would pass it through unwritten and the loop below
	// would log a false [created].
	const sessionResult: InstallResult = await (async () => {
		if (sessionStep.status === "would-create") {
			await scaffold(cwd, ".", "session");
			return { status: "created" as const, displayPath: ".aide/session.aide", message: "empty session record" };
		}
		return { status: "exists" as const, displayPath: ".aide/session.aide", message: "already present" };
	})();

	// Step 7 — Build the per-file log input. Brain.aide result is first
	// (always present), MCP result is second, then every planned step in order
	// with the hooks results at the position the hooks steps held.
	const toResult = (step: InitStep): InstallResult => {
		const displayPath = path.relative(cwd, step.filePath).split(path.sep).join("/");

		if (step.status === "would-create") return { status: "created", displayPath, message: step.name };
		if (step.status === "exists") return { status: "exists", displayPath, message: "already present" };
		if (step.status === "would-overwrite") {
			return { status: "skipped-drift", displayPath, message: "drifted from canonical — not overwritten" };
		}
		if (step.status === "would-skip" && step.configMalformed === true) {
			return { status: "skipped-malformed", displayPath, message: "not valid JSON — left unchanged" };
		}
		if (step.status === "would-skip") {
			return { status: "skipped-missing-canonical", displayPath, message: "canonical content unavailable" };
		}

		// "overwritten" must not appear on the CLI path — the would-create filter on
		// the non-hooks lists, and reportHooks for the hooks steps, ensure only
		// would-create steps and the `.gitignore` append reach applySteps. If
		// observed, it means the partition in step 4 broke.
		throw new Error(
			`Unexpected step status "${step.status}" for ${step.filePath} — the would-create filter is broken.`,
		);
	};

	// The session record result is last among the per-file lines.
	const results: InstallResult[] = [
		brainScaffoldResult,
		mcpResult,
		...stepsBeforeHooks.map(toResult),
		...hooks.results,
		...stepsAfterHooks.map(toResult),
		sessionResult,
	];

	// Step 8 — Print the per-file log: one line per artifact in collected order.
	for (const r of results) write(`[${r.status}] ${r.displayPath} — ${r.message}`);

	// Step 9 — Aggregate the warning input. Only skipped-drift,
	// skipped-missing-canonical and skipped-malformed entries surface in the
	// warning — `exists` means bytes already match canonical, so no action is needed.
	const warningSkipped = results.filter(
		(r) =>
			r.status === "skipped-drift" ||
			r.status === "skipped-missing-canonical" ||
			r.status === "skipped-malformed",
	);
	const warningFailed: InstallResult[] = [];

	// Step 10 — Render and write the warning block. Brain wiring and IDE
	// configuration are always deferred; the hooks line joins them when
	// reportHooks held the category back (merge, fix-the-file or global-install).
	const warning = renderWarning({
		skipped: warningSkipped,
		failed: warningFailed,
		deferredCategories: deferredCategories(hooks.followUp),
	});

	if (warning) {
		for (const line of warning.split("\n")) write(line);
	} else {
		write("Already set up.");
	}

	// Step 11 — Telemetry notice: last on screen, only after a completed install.
	await showTelemetryNotice({ write, interactive });

	// Step 12 — Always return 0. Non-zero exits happen only in the IIFE's catch.
	return 0;
}

/**
 * Parse `--brain <name>` or `--brain=<name>` from argv. Returns the validated
 * integration name, defaulting to `"obsidian"` when the flag is absent.
 *
 * Throws on empty value or on an unknown integration name not in
 * `BRAIN_INTEGRATIONS`.
 */
function parseBrain(argv: readonly string[]): string {
	const equalsForm = argv.find((a) => a.startsWith("--brain="));
	if (equalsForm) {
		const value = equalsForm.slice("--brain=".length).trim();
		if (value.length === 0) {
			throw new Error(
				`--brain requires a value. Registered integrations: ${BRAIN_INTEGRATIONS.join(", ")}.`,
			);
		}
		if (!(BRAIN_INTEGRATIONS as readonly string[]).includes(value)) {
			throw new Error(
				`Unknown --brain value "${value}". Registered integrations: ${BRAIN_INTEGRATIONS.join(", ")}.`,
			);
		}
		return value;
	}

	const idx = argv.indexOf("--brain");
	if (idx !== -1) {
		if (idx + 1 >= argv.length || argv[idx + 1].startsWith("-")) {
			throw new Error(
				`--brain requires a value. Registered integrations: ${BRAIN_INTEGRATIONS.join(", ")}.`,
			);
		}
		const value = argv[idx + 1].trim();
		if (value.length === 0) {
			throw new Error(
				`--brain requires a value. Registered integrations: ${BRAIN_INTEGRATIONS.join(", ")}.`,
			);
		}
		if (!(BRAIN_INTEGRATIONS as readonly string[]).includes(value)) {
			throw new Error(
				`Unknown --brain value "${value}". Registered integrations: ${BRAIN_INTEGRATIONS.join(", ")}.`,
			);
		}
		return value;
	}

	return "obsidian";
}

/**
 * Scan argv for any forbidden brain-shaped flag whose value is a backend-specific
 * datum. On detection, throw a clear error naming the offending flag and routing
 * the user to the `aide-brain` config flow.
 *
 * The forbidden set covers every flag the old install accepted plus common variants.
 * Both the bare-flag form (`--brain-path`) and the equals form
 * (`--brain-path=/foo`) are matched.
 *
 * Does NOT consume `--brain` (without a hyphen suffix) — that is `parseBrain`'s
 * flag.
 */
function assertNoForbiddenFlags(argv: readonly string[]): void {
	for (const arg of argv) {
		for (const flag of FORBIDDEN_BRAIN_FLAGS) {
			if (arg === flag || arg.startsWith(`${flag}=`)) {
				throw new Error(
					`Backend-specific flag ${flag} is not accepted at install time. Run /aide inside Claude Code; its first run wires the brain.`,
				);
			}
		}
	}
}

/**
 * CLI entry for `init`: prints help, refuses forbidden flags, parses
 * `--brain`, runs the install against `process.cwd()` and exits
 * with its code. Every exit path returns immediately after `process.exit` so
 * a stubbed exit can never fall through to a real install.
 *
 * Importing this module has no side effect: the top-level dispatcher
 * (`routeSubcommand` in src/index.ts) awaits this function when
 * `argv[2] === "init"`, mirroring how it drives `runSync`.
 */
export async function runInitCli(): Promise<void> {
	if (process.argv.includes("--help")) {
		process.stdout.write(
			`Usage: npx -y ${aidePackage.name}@<version> init [--brain <integration>] [--ide <choice>]\n` +
				`       ${aidePackage.command} init [--brain <integration>] [--ide <choice>]\n\n` +
				"What it installs:\n" +
				`  First, the aide MCP server globally (npm i -g ${aidePackage.name}) when it is\n` +
				"  not installed yet; if that install fails, nothing is written and init exits 1.\n" +
				`  If an older AIDE package still owns the ${aidePackage.command} command, init stops\n` +
				"  before installing, writes nothing, and names the command that fixes it.\n" +
				"  Then the complete methodology layer into the current project: the methodology\n" +
				"  pointer stub, the methodology doc set under .aide/docs/, the tool and hook\n" +
				"  reference under .aide/reference/, every pipeline agent definition\n" +
				"  under .claude/agents/aide/, the kanban-maintainer board agent under\n" +
				"  .claude/agents/kanban/, every skill template under .claude/skills/, the\n" +
				`  aide MCP server entry (${aidePackage.command}) merged into .mcp.json, the aide-tree\n` +
				"  launcher at .aide/bin/aide-tree.mjs, the README badge, and the bundled\n" +
				"  brain.aide template selected by --brain at .aide/config/brain.aide (with\n" +
				"  YAML null at the unwired slot), and the empty session record at\n" +
				"  .aide/session.aide (from the same scaffold the aide_scaffold tool uses).\n" +
				"  For a Claude Code project it also writes AIDE's hooks into a new\n" +
				"  .claude/settings.local.json and lists that file in the project's .gitignore\n" +
				"  (adding one line to an existing .gitignore when no line covers it yet). When\n" +
				"  the hooks need any other change to an existing file, nothing in the hooks\n" +
				"  category is written and an AIDE upgrade (ask /aide) applies it with your consent.\n" +
				"  Never overwrites existing files.\n\n" +
				"What it does NOT do:\n" +
				"  Never writes a .mcp.json brain entry (sync owns that, after the null slot\n" +
				"  is filled). Never seeds the brain's entry-point artifacts (playbook,\n" +
				"  research and kanban guides). Never creates the brain\n" +
				"  root directory. Never asks for a brain path, token, connection URI, or any\n" +
				"  other backend-specific value. Never accepts any backend-shaped flag\n" +
				"  (--brain-path, --vault-path, --brain-root, --brain-token, --brain-url,\n" +
				"  --brain-name).\n\n" +
				"Recognized flags:\n" +
				"  --help                  Print this message and exit.\n" +
				"  --brain <integration>   Select which bundled template scaffolds. Today the\n" +
				"                          only valid value is obsidian (the default when\n" +
				"                          --brain is omitted). Future integrations land their\n" +
				"                          own bundled templates and become valid --brain values\n" +
				"                          without changing this contract.\n" +
				"  --ide <choice>          Select which IDE preview wiring scaffolds. (Not yet\n" +
				"                          implemented.)\n\n" +
				"Post-install follow-up:\n" +
				"  Brain wiring       — open Claude Code and run /aide; on the first run,\n" +
				"                       its brain config flow will fill the unwired slot in\n" +
				"                       .aide/config/brain.aide, derive the brain MCP entry\n" +
				"                       through cli/sync, and seed the brain's entry-point\n" +
				"                       artifacts into your brain.\n" +
				`  Deferred IDE       — re-run: ${aidePackage.command} init --ide <choice>\n` +
				"  Skipped artifacts  — run /aide and ask it to upgrade AIDE.\n",
		);
		process.exit(0);
		return;
	}

	try {
		assertNoForbiddenFlags(process.argv.slice(2));
	} catch (err: unknown) {
		const message = err instanceof Error ? err.message : String(err);
		process.stderr.write(`Error: ${message}\n`);
		process.exit(1);
		return;
	}

	try {
		const brain = parseBrain(process.argv.slice(2));
		const code = await runInit(process.cwd(), undefined, { brain });
		process.exit(code);
	} catch (err: unknown) {
		const message = err instanceof Error ? err.message : String(err);
		process.stderr.write(`Error: ${message}\n`);
		process.exit(1);
	}
}
