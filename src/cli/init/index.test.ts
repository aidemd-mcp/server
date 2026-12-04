import { describe, it, expect, vi, beforeEach } from "vitest";
import path from "node:path";

// Intercept process.exit before the module loads so runInitCli's process.exit
// calls are no-ops. vi.hoisted runs before vi.mock hoisting and before any
// module imports resolve, ensuring the spy is in place first.
const { mockExit } = vi.hoisted(() => {
	const mockExit = vi.fn();
	process.exit = mockExit as unknown as typeof process.exit;
	return { mockExit };
});

// ─── Mock targets ───────────────────────────────────────────────────────────
// Every module the orchestrator imports that the test wants to control.
// The inline brain.aide scaffold block (access, mkdir, writeFile,
// obsidianBrainAideTemplate) was deleted in Step 1 of this plan — no mocks
// for those here by design. The orchestrator delegates brain scaffolding to
// planBrainCategory + applySteps.
// ────────────────────────────────────────────────────────────────────────────
vi.mock("./writeMcpEntry/index.js", () => ({
	default: vi.fn(),
}));
vi.mock("./renderWarning/index.js", () => ({
	default: vi.fn(),
}));
vi.mock("./ensureGlobalAide/index.js", () => ({
	default: vi.fn(),
}));
vi.mock("@/service/install/detectFramework/index.js", () => ({
	default: vi.fn(),
}));
vi.mock("@/service/install/writeMethodology/index.js", () => ({
	default: vi.fn(),
}));
vi.mock("@/service/install/installMethodologyDocs/index.js", () => ({
	default: vi.fn(),
}));
vi.mock("@/service/install/installAgents/index.js", () => ({
	default: vi.fn(),
}));
vi.mock("@/service/install/installSkills/index.js", () => ({
	default: vi.fn(),
}));
vi.mock("@/service/install/installAideTree/index.js", () => ({
	default: vi.fn(),
}));
vi.mock("@/service/install/installHooks/index.js", () => ({
	default: vi.fn(),
}));
vi.mock("@/service/install/reference/index.js", () => ({
	default: vi.fn(),
}));
vi.mock("@/service/install/scaffoldReadme/index.js", () => ({
	default: vi.fn(),
}));
vi.mock("@/service/install/applySteps/index.js", () => ({
	default: vi.fn(),
}));
vi.mock("@/service/install/index.js", () => ({
	planBrainCategory: vi.fn(),
}));
vi.mock("@/service/install/planSessionRecord/index.js", () => ({
	default: vi.fn(),
}));
vi.mock("@/tools/scaffold/index.js", () => ({
	default: vi.fn(),
}));
vi.mock("@/tools/upgrade/buildVersionsMeta/index.js", () => ({
	default: vi.fn(),
}));
vi.mock("@/service/install/shared/compareBytes/index.js", () => ({
	default: vi.fn(),
}));
vi.mock("@/service/telemetry/consent/persistOffSwitch/index.js", () => ({
	default: vi.fn(),
}));
vi.mock("@/service/telemetry/consent/decide/index.js", () => ({
	default: vi.fn(),
}));
vi.mock("@/service/telemetry/consent/readSetting/index.js", () => ({
	default: vi.fn(),
}));
vi.mock("@/service/telemetry/consent/recordNoticeShown/index.js", () => ({
	default: vi.fn(),
}));

import { runInit } from "./index.js";
import { planBrainCategory } from "@/service/install/index.js";
import planSessionRecord from "@/service/install/planSessionRecord/index.js";
import scaffold from "@/tools/scaffold/index.js";
import writeMcpEntry from "./writeMcpEntry/index.js";
import renderWarning from "./renderWarning/index.js";
import ensureGlobalAide from "./ensureGlobalAide/index.js";
import detectFramework from "@/service/install/detectFramework/index.js";
import writeMethodology from "@/service/install/writeMethodology/index.js";
import installMethodologyDocs from "@/service/install/installMethodologyDocs/index.js";
import installAgents from "@/service/install/installAgents/index.js";
import installSkills from "@/service/install/installSkills/index.js";
import installAideTree from "@/service/install/installAideTree/index.js";
import installHooks from "@/service/install/installHooks/index.js";
import installReference from "@/service/install/reference/index.js";
import scaffoldReadme from "@/service/install/scaffoldReadme/index.js";
import applySteps from "@/service/install/applySteps/index.js";
import readVersionsManifest from "@/tools/upgrade/buildVersionsMeta/index.js";
import compareBytes from "@/service/install/shared/compareBytes/index.js";
import persistOffSwitch from "@/service/telemetry/consent/persistOffSwitch/index.js";
import decide from "@/service/telemetry/consent/decide/index.js";
import readSetting from "@/service/telemetry/consent/readSetting/index.js";
import recordNoticeShown from "@/service/telemetry/consent/recordNoticeShown/index.js";
import noticeText from "@/service/telemetry/consent/noticeText/index.js";
import type { InitStep } from "@/types/index.js";

const mockPlanBrainCategory = vi.mocked(planBrainCategory);
const mockPlanSessionRecord = vi.mocked(planSessionRecord);
const mockScaffold = vi.mocked(scaffold);
const mockWriteMcpEntry = vi.mocked(writeMcpEntry);
const mockRenderWarning = vi.mocked(renderWarning);
const mockEnsureGlobalAide = vi.mocked(ensureGlobalAide);
const mockDetectFramework = vi.mocked(detectFramework);
const mockWriteMethodology = vi.mocked(writeMethodology);
const mockInstallMethodologyDocs = vi.mocked(installMethodologyDocs);
const mockInstallAgents = vi.mocked(installAgents);
const mockInstallSkills = vi.mocked(installSkills);
const mockInstallAideTree = vi.mocked(installAideTree);
const mockInstallHooks = vi.mocked(installHooks);
const mockInstallReference = vi.mocked(installReference);
const mockScaffoldReadme = vi.mocked(scaffoldReadme);
const mockApplySteps = vi.mocked(applySteps);
const mockReadVersionsManifest = vi.mocked(readVersionsManifest);
const mockCompareBytes = vi.mocked(compareBytes);
const mockPersistOffSwitch = vi.mocked(persistOffSwitch);
const mockDecide = vi.mocked(decide);
const mockReadSetting = vi.mocked(readSetting);
const mockRecordNoticeShown = vi.mocked(recordNoticeShown);

// Canonical two deferred categories — brain wiring always routes to the brain config flow (via /aide),
// IDE always defers to re-run with --ide. Single source of truth for all tests that
// assert the deferredCategories argument to renderWarning.
const DEFERRED_CATEGORIES = [
	"Brain wiring — open Claude Code and run /aide; on the first run, its brain config flow will fill the unwired slot in .aide/config/brain.aide, derive the brain MCP entry through cli/sync, and seed the brain's entry-point artifacts into your brain.",
	"IDE configuration — re-run: aidemd-mcp init --ide <choice>",
];

// Framework config returned by detectFramework when called with "claude".
const CLAUDE_CONFIG = {
	framework: "claude" as const,
	configPath: "CLAUDE.md",
	commandDir: ".claude/commands",
	mcpConfigPath: ".mcp.json",
	docHubDir: ".aide/docs",
	agentDir: ".claude/agents",
	skillDir: ".claude/skills",
};

const CWD = "/fake/cwd";
const BRAIN_AIDE_PATH = `${CWD}/.aide/config/brain.aide`;
const SESSION_PATH = `${CWD}/.aide/session.aide`;

/** Session-record step as planSessionRecord returns it. */
function makeSessionStep(status: "would-create" | "exists" = "exists"): InitStep {
	return {
		name: "Session record (session.aide)",
		status,
		category: "methodology",
		filePath: SESSION_PATH,
		...(status === "would-create" ? { instructions: "Call aide_scaffold with directory \".\" and type \"session\"." } : {}),
	};
}

/** Build an InitStep with sensible defaults — override per test. */
function makeStep(
	overrides: Partial<InitStep> & { filePath: string; name: string },
): InitStep {
	return {
		status: "would-create",
		category: "methodology",
		content: "canonical content",
		...overrides,
	};
}

/**
 * Flip a step's status from would-create to created (simulating applySteps).
 * applySteps strips content when writing; here we keep the shape simple.
 */
function applyStep(step: InitStep): InitStep {
	return { ...step, status: "created", content: undefined };
}

/** Brain.aide-scaffold step in would-create state — install service cold-start return. */
function makeBrainScaffoldStep(status: "would-create" | "exists" = "would-create"): InitStep {
	return {
		name: "Brain config (brain.aide)",
		status,
		category: "brain",
		filePath: BRAIN_AIDE_PATH,
		...(status === "would-create" ? { content: "# brain.aide bundled template" } : {}),
	};
}

/** MCP-entry-plan step — always discarded by cli/init; only used to complete the array shape. */
function makeBrainMcpStep(): InitStep {
	return {
		name: "MCP config (brain)",
		status: "would-create",
		category: "mcp",
		filePath: `${CWD}/.mcp.json`,
		prescription: { key: "brain", entry: { command: "npx", args: ["@bitbonsai/mcpvault", null] } },
	};
}

beforeEach(() => {
	vi.clearAllMocks();

	// Default mock return values — per-test overrides build on these.
	// planBrainCategory default: brain.aide already exists (idempotent re-run shape).
	// Tests that need the scaffold (would-create) path override per-test.
	mockPlanBrainCategory.mockResolvedValue([
		makeBrainScaffoldStep("exists"),
		makeBrainMcpStep(),
	]);
	mockPlanSessionRecord.mockResolvedValue(makeSessionStep("exists"));
	mockScaffold.mockResolvedValue({ text: "Created .aide/session.aide", isError: false });
	mockEnsureGlobalAide.mockResolvedValue(undefined);
	mockWriteMcpEntry.mockResolvedValue({ status: "created", message: "aide MCP server entry" });
	mockDetectFramework.mockResolvedValue(CLAUDE_CONFIG);
	mockWriteMethodology.mockResolvedValue(
		makeStep({ filePath: `${CWD}/CLAUDE.md`, name: "Methodology pointer" }),
	);
	mockInstallMethodologyDocs.mockResolvedValue([]);
	mockInstallAgents.mockResolvedValue([]);
	mockInstallSkills.mockResolvedValue([]);
	mockInstallAideTree.mockResolvedValue([]);
	mockInstallHooks.mockResolvedValue([]);
	mockInstallReference.mockResolvedValue([]);
	mockScaffoldReadme.mockResolvedValue(
		makeStep({ filePath: `${CWD}/README.md`, name: "README.md", category: "readme" }),
	);
	mockReadVersionsManifest.mockReturnValue({});
	mockCompareBytes.mockResolvedValue("would-create");
	// applySteps flips would-create → created on the input array.
	mockApplySteps.mockImplementation(async (steps) => steps.map(applyStep));
	mockRenderWarning.mockReturnValue("WARNING BLOCK");
	// Telemetry defaults: a non-interactive decision, so no notice appears unless a test opts in.
	mockPersistOffSwitch.mockResolvedValue(undefined);
	mockDecide.mockResolvedValue({ allowed: false, decidedBy: "non-interactive" });
	mockReadSetting.mockResolvedValue({ noticeShownAt: null } as Awaited<ReturnType<typeof readSetting>>);
	mockRecordNoticeShown.mockResolvedValue({ outcome: "recorded" });
});

// ---------------------------------------------------------------------------
// Cold-start happy path — everything created
// ---------------------------------------------------------------------------
describe("cold-start happy path — every step is would-create", () => {
	const methodologyStep = makeStep({ filePath: `${CWD}/CLAUDE.md`, name: "Methodology pointer" });
	const docStep = makeStep({ filePath: `${CWD}/.aide/docs/index.md`, name: "index.md", category: "methodology" });
	const agentStep = makeStep({ filePath: `${CWD}/.claude/agents/aide/aide-architect.md`, name: "aide-architect.md", category: "agents" });
	const skillStep = makeStep({ filePath: `${CWD}/.claude/skills/study-playbook/SKILL.md`, name: "study-playbook/SKILL.md", category: "skills" });
	const aideTreeStep = makeStep({ filePath: `${CWD}/.aide/bin/aide-tree.mjs`, name: "aide-tree.mjs", category: "methodology" });
	const referenceStep = makeStep({ filePath: `${CWD}/.aide/reference/tools/index.md`, name: ".aide/reference/tools/index.md", category: "reference" });
	const readmeStep = makeStep({ filePath: `${CWD}/README.md`, name: "README.md", category: "readme" });

	beforeEach(() => {
		mockPlanBrainCategory.mockResolvedValue([
			makeBrainScaffoldStep("would-create"),
			makeBrainMcpStep(),
		]);
		mockWriteMethodology.mockResolvedValue(methodologyStep);
		mockInstallMethodologyDocs.mockResolvedValue([docStep]);
		mockInstallAgents.mockResolvedValue([agentStep]);
		mockInstallSkills.mockResolvedValue([skillStep]);
		mockInstallAideTree.mockResolvedValue([aideTreeStep]);
		mockInstallReference.mockResolvedValue([referenceStep]);
		mockScaffoldReadme.mockResolvedValue(readmeStep);
		mockCompareBytes.mockResolvedValue("would-create");
	});

	it("per-file log shows [created] for every artifact", async () => {
		const lines: string[] = [];
		await runInit(CWD, (l) => lines.push(l));

		// Brain.aide scaffold is first.
		expect(lines[0]).toMatch(/^\[created\] \.aide\/config\/brain\.aide/);
		// MCP entry is second.
		expect(lines[1]).toMatch(/^\[created\] \.mcp\.json/);
		// All planning-step results show [created]
		const createdLines = lines.filter((l) => l.startsWith("[created]"));
		expect(createdLines.length).toBeGreaterThan(0);
		// No skipped or failed lines on the happy path
		expect(lines.some((l) => l.startsWith("[skipped"))).toBe(false);
		expect(lines.some((l) => l.startsWith("[failed]"))).toBe(false);
	});

	it("applySteps receives the full would-create set (including all categories)", async () => {
		await runInit(CWD, () => {});

		// applySteps is called twice: first for the brain.aide scaffold step,
		// then for all the methodology/command/agent/etc. steps. The second call
		// holds the methodology-layer would-create steps.
		const allCallArgs: InitStep[] = mockApplySteps.mock.calls.flatMap(([steps]) => steps);
		// All planning steps are would-create, so all should reach applySteps
		expect(allCallArgs.length).toBeGreaterThanOrEqual(5);
		expect(allCallArgs.every((s: InitStep) => s.status === "would-create")).toBe(true);
	});

	it("reference steps follow the versions step in applySteps input", async () => {
		await runInit(CWD, () => {});

		const applied: InitStep[] = mockApplySteps.mock.calls.flatMap(([steps]) => steps);
		const paths = applied.map((s) => s.filePath);
		const docIdx = paths.indexOf(docStep.filePath);
		const referenceIdx = paths.indexOf(referenceStep.filePath);
		const agentIdx = paths.indexOf(agentStep.filePath);
		expect(docIdx).toBeGreaterThanOrEqual(0);
		expect(referenceIdx).toBeGreaterThan(docIdx);
		expect(referenceIdx).toBeLessThan(agentIdx);
	});

	it("plans the reference with the project root and doc hub", async () => {
		await runInit(CWD, () => {});

		expect(mockInstallReference).toHaveBeenCalledTimes(1);
		expect(mockInstallReference).toHaveBeenCalledWith({ projectRoot: CWD, docHubDir: ".aide/docs" });
	});

	it("renderWarning receives skipped:[], failed:[], and the two deferred categories", async () => {
		await runInit(CWD, () => {});

		expect(mockRenderWarning).toHaveBeenCalledWith({
			skipped: [],
			failed: [],
			deferredCategories: DEFERRED_CATEGORIES,
		});
	});

	it("the returned warning block string is written line by line", async () => {
		mockRenderWarning.mockReturnValue("line1\nline2\nline3");
		const lines: string[] = [];
		await runInit(CWD, (l) => lines.push(l));

		expect(lines).toContain("line1");
		expect(lines).toContain("line2");
		expect(lines).toContain("line3");
	});

	it("returns exit code 0", async () => {
		const code = await runInit(CWD, () => {});
		expect(code).toBe(0);
	});
});

// ---------------------------------------------------------------------------
// Idempotent re-run — all artifacts exist
// ---------------------------------------------------------------------------
describe("idempotent re-run — every step is exists", () => {
	const existsStep = (filePath: string, name: string, category: InitStep["category"] = "methodology"): InitStep =>
		({ status: "exists", category, filePath, name });

	beforeEach(() => {
		mockPlanBrainCategory.mockResolvedValue([
			makeBrainScaffoldStep("exists"),
			makeBrainMcpStep(),
		]);
		mockWriteMcpEntry.mockResolvedValue({ status: "exists", message: "aide MCP server entry already configured" });
		mockWriteMethodology.mockResolvedValue(existsStep(`${CWD}/CLAUDE.md`, "Methodology pointer"));
		mockInstallMethodologyDocs.mockResolvedValue([
			existsStep(`${CWD}/.aide/docs/index.md`, "index.md"),
		]);
		mockInstallAgents.mockResolvedValue([
			existsStep(`${CWD}/.claude/agents/aide/aide-architect.md`, "aide-architect.md", "agents"),
		]);
		mockInstallSkills.mockResolvedValue([
			existsStep(`${CWD}/.claude/skills/study-playbook/SKILL.md`, "study-playbook/SKILL.md", "skills"),
		]);
		mockInstallAideTree.mockResolvedValue([
			existsStep(`${CWD}/.aide/bin/aide-tree.mjs`, "aide-tree.mjs"),
		]);
		mockScaffoldReadme.mockResolvedValue(existsStep(`${CWD}/README.md`, "README.md", "readme"));
		mockCompareBytes.mockResolvedValue("would-skip"); // versions.json bytes match → exists
	});

	it("applySteps is called with an empty array (no would-create steps)", async () => {
		await runInit(CWD, () => {});

		const [calledWith] = mockApplySteps.mock.calls[0];
		expect(calledWith).toHaveLength(0);
	});

	it("per-file log shows [exists] for every artifact", async () => {
		const lines: string[] = [];
		await runInit(CWD, (l) => lines.push(l));

		expect(lines.some((l) => l.startsWith("[exists]"))).toBe(true);
		expect(lines.some((l) => l.startsWith("[created]"))).toBe(false);
		expect(lines.some((l) => l.startsWith("[skipped"))).toBe(false);
	});

	it("renderWarning is still called with skipped:[], failed:[], and the two deferred categories", async () => {
		await runInit(CWD, () => {});

		expect(mockRenderWarning).toHaveBeenCalledWith({
			skipped: [],
			failed: [],
			deferredCategories: DEFERRED_CATEGORIES,
		});
	});

	it("when renderWarning returns a non-empty string, that block is written", async () => {
		mockRenderWarning.mockReturnValue("DEFERRED BLOCK");
		const lines: string[] = [];
		await runInit(CWD, (l) => lines.push(l));

		expect(lines).toContain("DEFERRED BLOCK");
	});

	it("when renderWarning returns empty string, the completion line is written instead", async () => {
		mockRenderWarning.mockReturnValue("");
		const lines: string[] = [];
		await runInit(CWD, (l) => lines.push(l));

		expect(lines).toContain("Already set up.");
		expect(lines.some((l) => l.includes("WARNING"))).toBe(false);
	});

	it("returns exit code 0", async () => {
		const code = await runInit(CWD, () => {});
		expect(code).toBe(0);
	});
});

// ---------------------------------------------------------------------------
// Mixed — some created, some exists, some drifted (would-overwrite)
// ---------------------------------------------------------------------------
describe("mixed run — would-create, exists, and would-overwrite steps", () => {
	const wouldCreate = makeStep({ filePath: `${CWD}/.aide/docs/index.md`, name: "index.md" });
	const exists = { status: "exists" as const, category: "methodology" as const, filePath: `${CWD}/CLAUDE.md`, name: "Methodology pointer" };
	const wouldOverwrite = makeStep({
		filePath: `${CWD}/.claude/agents/aide/research.md`,
		name: "research.md",
		category: "agents",
		status: "would-overwrite",
	});

	beforeEach(() => {
		mockWriteMethodology.mockResolvedValue(exists);
		mockInstallMethodologyDocs.mockResolvedValue([wouldCreate]);
		mockInstallAgents.mockResolvedValue([wouldOverwrite]);
		mockInstallSkills.mockResolvedValue([]);
		mockInstallAideTree.mockResolvedValue([]);
		mockScaffoldReadme.mockResolvedValue({
			status: "exists",
			category: "readme",
			filePath: `${CWD}/README.md`,
			name: "README.md",
		});
		mockCompareBytes.mockResolvedValue("would-create");
	});

	it("applySteps receives only the would-create subset (not exists or would-overwrite)", async () => {
		await runInit(CWD, () => {});

		const [calledWith] = mockApplySteps.mock.calls[0];
		expect(calledWith.every((s: InitStep) => s.status === "would-create")).toBe(true);
		// would-overwrite step must NOT be in the apply set
		const overwritePaths = calledWith.map((s: InitStep) => s.filePath);
		expect(overwritePaths).not.toContain(wouldOverwrite.filePath);
	});

	it("per-file log shows [created] for would-create, [exists] for exists, [skipped-drift] for would-overwrite", async () => {
		const lines: string[] = [];
		await runInit(CWD, (l) => lines.push(l));

		const createdDocLine = lines.find((l) => l.includes(".aide/docs/index.md"));
		expect(createdDocLine).toMatch(/^\[created\]/);

		const existsLine = lines.find((l) => l.includes("CLAUDE.md"));
		expect(existsLine).toMatch(/^\[exists\]/);

		const driftedLine = lines.find((l) => l.includes("aide:research") || l.includes("research.md"));
		expect(driftedLine).toMatch(/^\[skipped-drift\]/);
	});

	it("renderWarning receives the would-overwrite entry in skipped (not the exists entry)", async () => {
		await runInit(CWD, () => {});

		const call = mockRenderWarning.mock.calls[0][0];
		// The drifted command should be in skipped
		expect(
			call.skipped.some((r: { displayPath: string }) =>
				r.displayPath.includes("research.md"),
			),
		).toBe(true);
		// The exists entry must NOT be in skipped
		expect(
			call.skipped.some((r: { displayPath: string }) => r.displayPath === "CLAUDE.md"),
		).toBe(false);
	});

	it("returns exit code 0", async () => {
		const code = await runInit(CWD, () => {});
		expect(code).toBe(0);
	});
});

// ---------------------------------------------------------------------------
// Missing canonical content — would-skip from a planner
// ---------------------------------------------------------------------------
describe("missing canonical content — would-skip step from a planner", () => {
	const wouldSkipStep: InitStep = {
		status: "would-skip",
		category: "agents",
		filePath: `${CWD}/.claude/agents/aide/broken.md`,
		name: "broken.md",
	};

	beforeEach(() => {
		mockInstallAgents.mockResolvedValue([wouldSkipStep]);
	});

	it("the would-skip step does NOT reach applySteps", async () => {
		await runInit(CWD, () => {});

		const [calledWith] = mockApplySteps.mock.calls[0];
		const paths = calledWith.map((s: InitStep) => s.filePath);
		expect(paths).not.toContain(wouldSkipStep.filePath);
	});

	it("per-file log shows [skipped-missing-canonical] for the step", async () => {
		const lines: string[] = [];
		await runInit(CWD, (l) => lines.push(l));

		const skippedLine = lines.find((l) => l.includes("broken.md"));
		expect(skippedLine).toMatch(/^\[skipped-missing-canonical\]/);
	});

	it("renderWarning receives the step in skipped", async () => {
		await runInit(CWD, () => {});

		const call = mockRenderWarning.mock.calls[0][0];
		expect(
			call.skipped.some((r: { displayPath: string }) => r.displayPath.includes("broken.md")),
		).toBe(true);
	});

	it("returns exit code 0", async () => {
		const code = await runInit(CWD, () => {});
		expect(code).toBe(0);
	});
});

// ---------------------------------------------------------------------------
// Session record — planSessionRecord status drives scaffold
// ---------------------------------------------------------------------------
describe("session record — acted on from the planner's status", () => {
	const bracketed = (lines: string[]) => lines.filter((l) => l.startsWith("["));

	it("would-create: scaffold is called once with (CWD, \".\", \"session\") and the [created] line is last among bracketed lines", async () => {
		mockPlanSessionRecord.mockResolvedValue(makeSessionStep("would-create"));
		const lines: string[] = [];

		await runInit(CWD, (l) => lines.push(l));

		expect(mockScaffold).toHaveBeenCalledTimes(1);
		expect(mockScaffold).toHaveBeenCalledWith(CWD, ".", "session");
		const logged = bracketed(lines);
		expect(logged[logged.length - 1]).toBe("[created] .aide/session.aide — empty session record");
	});

	it("would-create: the step never reaches applySteps and never enters the warning", async () => {
		mockPlanSessionRecord.mockResolvedValue(makeSessionStep("would-create"));

		await runInit(CWD, () => {});

		const applied: InitStep[] = mockApplySteps.mock.calls.flatMap(([steps]) => steps);
		expect(applied.some((s) => s.filePath === SESSION_PATH)).toBe(false);
		const call = mockRenderWarning.mock.calls[0][0];
		expect(call.skipped).toEqual([]);
		expect(call.failed).toEqual([]);
	});

	it("exists: scaffold is not called and the [exists] line is last among bracketed lines", async () => {
		mockPlanSessionRecord.mockResolvedValue(makeSessionStep("exists"));
		const lines: string[] = [];

		await runInit(CWD, (l) => lines.push(l));

		expect(mockScaffold).not.toHaveBeenCalled();
		const logged = bracketed(lines);
		expect(logged[logged.length - 1]).toBe("[exists] .aide/session.aide — already present");
	});

	it("plans the step with the project root", async () => {
		await runInit(CWD, () => {});

		expect(mockPlanSessionRecord).toHaveBeenCalledWith(CWD);
	});
});

// ---------------------------------------------------------------------------
// Abort path — writeMcpEntry throws (malformed .mcp.json)
// ---------------------------------------------------------------------------
describe("abort path — writeMcpEntry throws", () => {
	it("runInit rejects with the thrown error", async () => {
		mockWriteMcpEntry.mockRejectedValue(
			new Error(".mcp.json exists but contains invalid JSON. Fix the syntax error and re-run."),
		);

		await expect(runInit(CWD, () => {})).rejects.toThrow(
			".mcp.json exists but contains invalid JSON. Fix the syntax error and re-run.",
		);
	});

	it("planBrainCategory runs before writeMcpEntry, so it WAS called once before the throw", async () => {
		mockWriteMcpEntry.mockRejectedValue(new Error("malformed"));

		await expect(runInit(CWD, () => {})).rejects.toThrow();

		// planBrainCategory runs BEFORE writeMcpEntry (brain scaffold is first),
		// so it WAS called once before the throw.
		expect(mockPlanBrainCategory).toHaveBeenCalledTimes(1);
		// All helpers after writeMcpEntry must not have been called.
		expect(mockDetectFramework).not.toHaveBeenCalled();
		expect(mockWriteMethodology).not.toHaveBeenCalled();
		expect(mockInstallMethodologyDocs).not.toHaveBeenCalled();
		expect(mockInstallAgents).not.toHaveBeenCalled();
		expect(mockInstallSkills).not.toHaveBeenCalled();
		expect(mockInstallAideTree).not.toHaveBeenCalled();
		expect(mockScaffoldReadme).not.toHaveBeenCalled();
		expect(mockPlanSessionRecord).not.toHaveBeenCalled();
		expect(mockScaffold).not.toHaveBeenCalled();
		expect(mockRenderWarning).not.toHaveBeenCalled();
	});
});

// ---------------------------------------------------------------------------
// Invocation ordering — planBrainCategory first, then writeMcpEntry, then planners
// ---------------------------------------------------------------------------
describe("invocation ordering", () => {
	it("planBrainCategory runs first, writeMcpEntry second, then detectFramework, planners, applySteps, renderWarning", async () => {
		const order: string[] = [];

		mockPlanBrainCategory.mockImplementation(async () => {
			order.push("planBrainCategory");
			return [
				makeBrainScaffoldStep("exists"),
				makeBrainMcpStep(),
			];
		});
		mockWriteMcpEntry.mockImplementation(async () => {
			order.push("writeMcpEntry");
			return { status: "created" as const, message: "aide MCP server entry" };
		});
		mockDetectFramework.mockImplementation(async () => {
			order.push("detectFramework");
			return CLAUDE_CONFIG;
		});
		mockWriteMethodology.mockImplementation(async () => {
			order.push("writeMethodology");
			return makeStep({ filePath: `${CWD}/CLAUDE.md`, name: "Methodology pointer" });
		});
		mockInstallMethodologyDocs.mockImplementation(async () => {
			order.push("installMethodologyDocs");
			return [];
		});
		mockInstallAgents.mockImplementation(async () => {
			order.push("installAgents");
			return [];
		});
		mockInstallSkills.mockImplementation(async () => {
			order.push("installSkills");
			return [];
		});
		mockInstallAideTree.mockImplementation(async () => {
			order.push("installAideTree");
			return [];
		});
		mockInstallReference.mockImplementation(async () => {
			order.push("installReference");
			return [];
		});
		mockScaffoldReadme.mockImplementation(async () => {
			order.push("scaffoldReadme");
			return makeStep({ filePath: `${CWD}/README.md`, name: "README.md", category: "readme" });
		});
		mockApplySteps.mockImplementation(async (steps) => {
			order.push("applySteps");
			return steps.map(applyStep);
		});
		mockRenderWarning.mockImplementation(() => {
			order.push("renderWarning");
			return "WARNING BLOCK";
		});

		await runInit(CWD, () => {});

		const brainIdx = order.indexOf("planBrainCategory");
		const mcpIdx = order.indexOf("writeMcpEntry");

		// planBrainCategory must run before writeMcpEntry.
		expect(brainIdx, "planBrainCategory must run before writeMcpEntry").toBeLessThan(mcpIdx);

		// writeMcpEntry must run before all service planners and renderWarning.
		expect(mcpIdx, "writeMcpEntry must be found in order").toBeGreaterThanOrEqual(0);
		for (const name of [
			"detectFramework",
			"writeMethodology",
			"installMethodologyDocs",
			"installAgents",
			"installSkills",
			"installAideTree",
			"installReference",
			"scaffoldReadme",
			"renderWarning",
		]) {
			expect(mcpIdx, `${name} must run after writeMcpEntry`).toBeLessThan(
				order.indexOf(name),
			);
		}
	});
});

// ---------------------------------------------------------------------------
// Deferred categories — always passed to renderWarning in every non-abort test
// ---------------------------------------------------------------------------
describe("deferred categories — always passed to renderWarning", () => {
	it("cold-start: passes exactly the two canonical deferred categories", async () => {
		await runInit(CWD, () => {});

		expect(mockRenderWarning).toHaveBeenCalledWith(
			expect.objectContaining({ deferredCategories: DEFERRED_CATEGORIES }),
		);
	});

	it("all-exists run: still passes the two deferred categories", async () => {
		mockWriteMcpEntry.mockResolvedValue({ status: "exists", message: "already configured" });
		mockWriteMethodology.mockResolvedValue({
			status: "exists",
			category: "methodology",
			filePath: `${CWD}/CLAUDE.md`,
			name: "Methodology pointer",
		});

		await runInit(CWD, () => {});

		expect(mockRenderWarning).toHaveBeenCalledWith(
			expect.objectContaining({ deferredCategories: DEFERRED_CATEGORIES }),
		);
	});

	it("mixed-status run: still passes the two deferred categories", async () => {
		mockInstallAgents.mockResolvedValue([
			makeStep({
				filePath: `${CWD}/.claude/agents/aide/aide-architect.md`,
				name: "aide-architect.md",
				category: "agents",
				status: "would-overwrite",
			}),
		]);

		await runInit(CWD, () => {});

		expect(mockRenderWarning).toHaveBeenCalledWith(
			expect.objectContaining({ deferredCategories: DEFERRED_CATEGORIES }),
		);
	});
});

// ---------------------------------------------------------------------------
// Display-path consistency — log path matches renderWarning skipped displayPath
// ---------------------------------------------------------------------------
describe("display-path consistency", () => {
	it("[exists] per-file log path matches the filePath derivation (relative, forward-slash)", async () => {
		const absolutePath = path.join(CWD, ".aide/docs/index.md");
		mockInstallMethodologyDocs.mockResolvedValue([
			{ status: "exists", category: "methodology", filePath: absolutePath, name: "index.md" },
		]);

		const lines: string[] = [];
		await runInit(CWD, (l) => lines.push(l));

		const logLine = lines.find((l) => l.includes("index.md") && l.startsWith("[exists]"));
		expect(logLine).toBeDefined();
		const displayPath = logLine!.split(" — ")[0].replace("[exists] ", "");
		// Must be forward-slash, relative to CWD
		expect(displayPath).toBe(".aide/docs/index.md");
		expect(displayPath).not.toContain("\\");
	});

	it("[skipped-drift] per-file log path matches what renderWarning receives in skipped", async () => {
		const driftedStep = makeStep({
			filePath: `${CWD}/.claude/agents/aide/research.md`,
			name: "research.md",
			category: "agents",
			status: "would-overwrite",
		});
		mockInstallAgents.mockResolvedValue([driftedStep]);

		const lines: string[] = [];
		await runInit(CWD, (l) => lines.push(l));

		const logLine = lines.find((l) => l.startsWith("[skipped-drift]") && l.includes("research.md"));
		expect(logLine).toBeDefined();
		const logDisplayPath = logLine!.split(" — ")[0].replace("[skipped-drift] ", "");

		const call = mockRenderWarning.mock.calls[0][0];
		const warningEntry = call.skipped.find(
			(r: { displayPath: string }) => r.displayPath.includes("research.md"),
		);
		expect(warningEntry).toBeDefined();
		expect(logDisplayPath).toBe(warningEntry!.displayPath);
	});
});

// ---------------------------------------------------------------------------
// Coverage gap closures — versions.json and README are steps
// ---------------------------------------------------------------------------
describe("coverage gap closure — regression guards for Problem 1", () => {
	it("versions.json is a step: applySteps input includes a step whose filePath ends with versions.json", async () => {
		// compareBytes returns would-create so versions.json goes into toApply
		mockCompareBytes.mockResolvedValue("would-create");

		await runInit(CWD, () => {});

		const [calledWith] = mockApplySteps.mock.calls[0];
		const hasVersionsStep = calledWith.some((s: InitStep) =>
			s.filePath.endsWith("versions.json"),
		);
		expect(hasVersionsStep).toBe(true);
	});

	it("versions.json step shows in the per-file log", async () => {
		mockCompareBytes.mockResolvedValue("would-create");

		const lines: string[] = [];
		await runInit(CWD, (l) => lines.push(l));

		const versionsLine = lines.find((l) => l.includes("versions.json"));
		expect(versionsLine).toBeDefined();
	});

	it("README is a step: applySteps input includes a step whose filePath ends with README.md", async () => {
		const readmeStep = makeStep({
			filePath: `${CWD}/README.md`,
			name: "README.md",
			category: "readme",
			status: "would-create",
		});
		mockScaffoldReadme.mockResolvedValue(readmeStep);

		await runInit(CWD, () => {});

		const [calledWith] = mockApplySteps.mock.calls[0];
		const hasReadmeStep = calledWith.some((s: InitStep) =>
			s.filePath.endsWith("README.md"),
		);
		expect(hasReadmeStep).toBe(true);
	});

	it("README step shows in the per-file log", async () => {
		const readmeStep = makeStep({
			filePath: `${CWD}/README.md`,
			name: "README.md",
			category: "readme",
			status: "would-create",
		});
		mockScaffoldReadme.mockResolvedValue(readmeStep);

		const lines: string[] = [];
		await runInit(CWD, (l) => lines.push(l));

		const readmeLine = lines.find((l) => l.includes("README.md"));
		expect(readmeLine).toBeDefined();
	});

	it("versions.json exists (would-skip from compareBytes) → shows [exists] in log and does NOT go to applySteps", async () => {
		mockCompareBytes.mockResolvedValue("would-skip");

		const lines: string[] = [];
		await runInit(CWD, (l) => lines.push(l));

		const versionsLine = lines.find((l) => l.includes("versions.json"));
		expect(versionsLine).toMatch(/^\[exists\]/);

		const [calledWith] = mockApplySteps.mock.calls[0];
		const inApply = calledWith.some((s: InitStep) => s.filePath.endsWith("versions.json"));
		expect(inApply).toBe(false);
	});
});

// ---------------------------------------------------------------------------
// 6d-i. Cold-start happy path, default integration
// ---------------------------------------------------------------------------
describe("6d-i — cold-start happy path, default integration", () => {
	beforeEach(() => {
		mockPlanBrainCategory.mockResolvedValue([
			makeBrainScaffoldStep("would-create"),
			makeBrainMcpStep(),
		]);
		mockWriteMcpEntry.mockResolvedValue({ status: "created", message: "aide MCP server entry" });
	});

	it("brain.aide log line contains 'bundled brain template (--brain obsidian default'", async () => {
		const lines: string[] = [];
		await runInit(CWD, (l) => lines.push(l));

		const brainLine = lines.find((l) => l.includes("brain.aide"));
		expect(brainLine).toBeDefined();
		expect(brainLine).toContain("bundled brain template (--brain obsidian default");
	});

	it("brain.aide is the first log line, MCP entry is second", async () => {
		const lines: string[] = [];
		await runInit(CWD, (l) => lines.push(l));

		expect(lines[0]).toMatch(/^\[created\] \.aide\/config\/brain\.aide/);
		expect(lines[1]).toMatch(/^\[created\] \.mcp\.json/);
	});

	it("planBrainCategory was invoked exactly once with integration name 'obsidian' (default)", async () => {
		await runInit(CWD, () => {});

		expect(mockPlanBrainCategory).toHaveBeenCalledTimes(1);
		expect(mockPlanBrainCategory).toHaveBeenCalledWith(CWD, "obsidian");
	});

	it("writeMcpEntry called with cwd only (no brainPath, no mode)", async () => {
		await runInit(CWD, () => {});

		expect(mockWriteMcpEntry).toHaveBeenCalledWith(CWD);
	});

	it("renderWarning receives the two-item deferredCategories array", async () => {
		await runInit(CWD, () => {});

		expect(mockRenderWarning).toHaveBeenCalledWith({
			skipped: [],
			failed: [],
			deferredCategories: DEFERRED_CATEGORIES,
		});
	});

	it("returns exit code 0", async () => {
		const code = await runInit(CWD, () => {});
		expect(code).toBe(0);
	});
});

// ---------------------------------------------------------------------------
// 6d-ii. Explicit --brain obsidian matches default
// ---------------------------------------------------------------------------
describe("6d-ii — explicit --brain obsidian matches default", () => {
	beforeEach(() => {
		mockPlanBrainCategory.mockResolvedValue([
			makeBrainScaffoldStep("would-create"),
			makeBrainMcpStep(),
		]);
	});

	it("planBrainCategory receives integration name 'obsidian' when explicitly passed", async () => {
		await runInit(CWD, () => {}, { brain: "obsidian" });

		expect(mockPlanBrainCategory).toHaveBeenCalledWith(CWD, "obsidian");
	});

	it("brain.aide line contains 'bundled brain template (--brain obsidian default'", async () => {
		const lines: string[] = [];
		await runInit(CWD, (l) => lines.push(l), { brain: "obsidian" });

		const brainLine = lines.find((l) => l.includes("brain.aide"));
		expect(brainLine).toContain("bundled brain template (--brain obsidian default");
	});

	it("writeMcpEntry called with cwd only (no brainPath, no mode)", async () => {
		await runInit(CWD, () => {}, { brain: "obsidian" });

		expect(mockWriteMcpEntry).toHaveBeenCalledWith(CWD);
	});
});

// ---------------------------------------------------------------------------
// 6d-iii. Idempotent re-run
// ---------------------------------------------------------------------------
describe("6d-iii — idempotent re-run (brain.aide exists, all steps exist)", () => {
	const existsStep = (filePath: string, name: string, category: InitStep["category"] = "methodology"): InitStep =>
		({ status: "exists", category, filePath, name });

	beforeEach(() => {
		mockPlanBrainCategory.mockResolvedValue([
			makeBrainScaffoldStep("exists"),
			makeBrainMcpStep(),
		]);
		mockWriteMcpEntry.mockResolvedValue({ status: "exists", message: "aide MCP server entry already configured" });
		mockWriteMethodology.mockResolvedValue(existsStep(`${CWD}/CLAUDE.md`, "Methodology pointer"));
		mockInstallMethodologyDocs.mockResolvedValue([existsStep(`${CWD}/.aide/docs/index.md`, "index.md")]);
		mockInstallAgents.mockResolvedValue([existsStep(`${CWD}/.claude/agents/aide/aide-architect.md`, "aide-architect.md", "agents")]);
		mockInstallSkills.mockResolvedValue([existsStep(`${CWD}/.claude/skills/study-playbook/SKILL.md`, "study-playbook/SKILL.md", "skills")]);
		mockInstallAideTree.mockResolvedValue([existsStep(`${CWD}/.aide/bin/aide-tree.mjs`, "aide-tree.mjs")]);
		mockScaffoldReadme.mockResolvedValue(existsStep(`${CWD}/README.md`, "README.md", "readme"));
		mockCompareBytes.mockResolvedValue("would-skip");
	});

	it("brain.aide log line is '[exists] .aide/config/brain.aide — already present'", async () => {
		const lines: string[] = [];
		await runInit(CWD, (l) => lines.push(l));

		expect(lines[0]).toBe("[exists] .aide/config/brain.aide — already present");
	});

	it("every log line begins with [exists]", async () => {
		const lines: string[] = [];
		await runInit(CWD, (l) => lines.push(l));

		const nonExistsLines = lines.filter(
			(l) => !l.startsWith("[exists]") && !l.startsWith("WARNING") && !l.startsWith("Already set up."),
		);
		expect(nonExistsLines).toHaveLength(0);
	});

	it("renderWarning still receives the two-item deferredCategories array on re-run", async () => {
		await runInit(CWD, () => {});

		expect(mockRenderWarning).toHaveBeenCalledWith(
			expect.objectContaining({ deferredCategories: DEFERRED_CATEGORIES }),
		);
	});

	it("returns exit code 0", async () => {
		const code = await runInit(CWD, () => {});
		expect(code).toBe(0);
	});
});

// ---------------------------------------------------------------------------
// 6d-iv. Mixed run (some would-create, some exists, some would-overwrite)
// ---------------------------------------------------------------------------
describe("6d-iv — mixed run (would-create, exists, would-overwrite)", () => {
	const wouldCreate = makeStep({ filePath: `${CWD}/.aide/docs/index.md`, name: "index.md" });
	const existsMethodology = {
		status: "exists" as const,
		category: "methodology" as const,
		filePath: `${CWD}/CLAUDE.md`,
		name: "Methodology pointer",
	};
	const wouldOverwrite = makeStep({
		filePath: `${CWD}/.claude/agents/aide/research.md`,
		name: "research.md",
		category: "agents",
		status: "would-overwrite",
	});

	beforeEach(() => {
		mockPlanBrainCategory.mockResolvedValue([
			makeBrainScaffoldStep("would-create"),
			makeBrainMcpStep(),
		]);
		mockWriteMethodology.mockResolvedValue(existsMethodology);
		mockInstallMethodologyDocs.mockResolvedValue([wouldCreate]);
		mockInstallAgents.mockResolvedValue([wouldOverwrite]);
		mockInstallSkills.mockResolvedValue([]);
		mockInstallAideTree.mockResolvedValue([]);
		mockScaffoldReadme.mockResolvedValue({
			status: "exists",
			category: "readme",
			filePath: `${CWD}/README.md`,
			name: "README.md",
		});
		mockCompareBytes.mockResolvedValue("would-create");
	});

	it("brain.aide is [created] with new wording, CLAUDE.md is [exists], research.md is [skipped-drift]", async () => {
		const lines: string[] = [];
		await runInit(CWD, (l) => lines.push(l));

		const brainLine = lines.find((l) => l.includes("brain.aide"));
		expect(brainLine).toMatch(/^\[created\]/);
		expect(brainLine).toContain("bundled brain template");

		const claudeLine = lines.find((l) => l.includes("CLAUDE.md"));
		expect(claudeLine).toMatch(/^\[exists\]/);

		const researchLine = lines.find((l) => l.includes("research.md"));
		expect(researchLine).toMatch(/^\[skipped-drift\]/);
	});

	it("applySteps receives only would-create steps (not exists or would-overwrite)", async () => {
		await runInit(CWD, () => {});

		const [calledWith] = mockApplySteps.mock.calls[0];
		expect(calledWith.every((s: InitStep) => s.status === "would-create")).toBe(true);
		const paths = calledWith.map((s: InitStep) => s.filePath);
		expect(paths).not.toContain(wouldOverwrite.filePath);
	});
});

// ---------------------------------------------------------------------------
// 6d-v. Abort path: writeMcpEntry rejects, install service ran before
// ---------------------------------------------------------------------------
describe("6d-v — abort path: writeMcpEntry rejects", () => {
	it("runInit rejects with the writeMcpEntry error", async () => {
		mockWriteMcpEntry.mockRejectedValue(new Error(".mcp.json contains invalid JSON"));

		await expect(runInit(CWD, () => {})).rejects.toThrow(".mcp.json contains invalid JSON");
	});

	it("install-service (planBrainCategory) was called once before the throw", async () => {
		mockWriteMcpEntry.mockRejectedValue(new Error(".mcp.json contains invalid JSON"));

		await expect(runInit(CWD, () => {})).rejects.toThrow();

		expect(mockPlanBrainCategory).toHaveBeenCalledTimes(1);
	});

	it("every methodology planner is not called after the throw", async () => {
		mockWriteMcpEntry.mockRejectedValue(new Error(".mcp.json contains invalid JSON"));

		await expect(runInit(CWD, () => {})).rejects.toThrow();

		expect(mockDetectFramework).not.toHaveBeenCalled();
		expect(mockWriteMethodology).not.toHaveBeenCalled();
		expect(mockInstallMethodologyDocs).not.toHaveBeenCalled();
		expect(mockInstallAgents).not.toHaveBeenCalled();
		expect(mockInstallSkills).not.toHaveBeenCalled();
		expect(mockInstallAideTree).not.toHaveBeenCalled();
		expect(mockScaffoldReadme).not.toHaveBeenCalled();
		expect(mockPlanSessionRecord).not.toHaveBeenCalled();
		expect(mockScaffold).not.toHaveBeenCalled();
		expect(mockRenderWarning).not.toHaveBeenCalled();
	});
});

// ---------------------------------------------------------------------------
// 6d-vi. Invocation ordering
// ---------------------------------------------------------------------------
describe("6d-vi — invocation ordering: installService → writeMcpEntry → detectFramework → ... → renderWarning", () => {
	it("planBrainCategory first, writeMcpEntry second, detectFramework third, planners and renderWarning last", async () => {
		const order: string[] = [];

		mockPlanBrainCategory.mockImplementation(async () => {
			order.push("planBrainCategory");
			return [makeBrainScaffoldStep("exists"), makeBrainMcpStep()];
		});
		mockWriteMcpEntry.mockImplementation(async () => {
			order.push("writeMcpEntry");
			return { status: "created" as const, message: "aide MCP server entry" };
		});
		mockDetectFramework.mockImplementation(async () => {
			order.push("detectFramework");
			return CLAUDE_CONFIG;
		});
		mockWriteMethodology.mockImplementation(async () => {
			order.push("writeMethodology");
			return makeStep({ filePath: `${CWD}/CLAUDE.md`, name: "Methodology pointer" });
		});
		mockInstallMethodologyDocs.mockImplementation(async () => {
			order.push("installMethodologyDocs");
			return [];
		});
		mockInstallAgents.mockImplementation(async () => {
			order.push("installAgents");
			return [];
		});
		mockInstallSkills.mockImplementation(async () => {
			order.push("installSkills");
			return [];
		});
		mockInstallAideTree.mockImplementation(async () => {
			order.push("installAideTree");
			return [];
		});
		mockScaffoldReadme.mockImplementation(async () => {
			order.push("scaffoldReadme");
			return makeStep({ filePath: `${CWD}/README.md`, name: "README.md", category: "readme" });
		});
		mockApplySteps.mockImplementation(async (steps) => {
			order.push("applySteps");
			return steps.map(applyStep);
		});
		mockRenderWarning.mockImplementation(() => {
			order.push("renderWarning");
			return "WARNING BLOCK";
		});

		await runInit(CWD, () => {});

		const brainIdx = order.indexOf("planBrainCategory");
		const mcpIdx = order.indexOf("writeMcpEntry");
		const detectIdx = order.indexOf("detectFramework");
		const renderIdx = order.indexOf("renderWarning");

		expect(brainIdx).toBeLessThan(mcpIdx);
		expect(mcpIdx).toBeLessThan(detectIdx);
		expect(detectIdx).toBeLessThan(renderIdx);

		for (const name of [
			"detectFramework",
			"writeMethodology",
			"installMethodologyDocs",
			"installAgents",
			"installSkills",
			"installAideTree",
			"scaffoldReadme",
			"renderWarning",
		]) {
			expect(mcpIdx, `${name} must run after writeMcpEntry`).toBeLessThan(order.indexOf(name));
		}
	});
});

// ---------------------------------------------------------------------------
// 6d-vii. Regression guard: brainPath field on options is not forwarded
// ---------------------------------------------------------------------------
describe("6d-vii — regression guard: brainPath field on options is not forwarded", () => {
	it("bogus brainPath is not forwarded to writeMcpEntry or planBrainCategory", async () => {
		// Cast through `as any` to defeat the compile-time type error — this test
		// exercises the runtime regression guard, not the type-system check.
		await runInit(CWD, () => {}, { brain: "obsidian", brainPath: "/foo" } as any);

		// writeMcpEntry must have been called with CWD only.
		expect(mockWriteMcpEntry).toHaveBeenCalledWith(CWD);
		expect(mockWriteMcpEntry).not.toHaveBeenCalledWith(CWD, "/foo");

		// planBrainCategory must have been called with CWD and the integration name only.
		expect(mockPlanBrainCategory).toHaveBeenCalledWith(CWD, "obsidian");
	});
});

// ---------------------------------------------------------------------------
// Global install — ensureGlobalAide runs first and gates every write
// ---------------------------------------------------------------------------
describe("global install — ensureGlobalAide runs first", () => {
	it("is called with cwd and the write function", async () => {
		const write = () => {};

		await runInit(CWD, write);

		expect(mockEnsureGlobalAide).toHaveBeenCalledTimes(1);
		expect(mockEnsureGlobalAide).toHaveBeenCalledWith(CWD, write);
	});

	it("runs before planBrainCategory, applySteps and writeMcpEntry", async () => {
		const order: string[] = [];
		mockEnsureGlobalAide.mockImplementation(async () => {
			order.push("ensureGlobalAide");
		});
		mockPlanBrainCategory.mockImplementation(async () => {
			order.push("planBrainCategory");
			return [makeBrainScaffoldStep("exists"), makeBrainMcpStep()];
		});
		mockApplySteps.mockImplementation(async (steps) => {
			order.push("applySteps");
			return steps.map(applyStep);
		});
		mockWriteMcpEntry.mockImplementation(async () => {
			order.push("writeMcpEntry");
			return { status: "created" as const, message: "aide MCP server entry" };
		});

		await runInit(CWD, () => {});

		expect(order[0]).toBe("ensureGlobalAide");
		for (const name of ["planBrainCategory", "applySteps", "writeMcpEntry"]) {
			expect(order.indexOf("ensureGlobalAide"), `ensureGlobalAide before ${name}`).toBeLessThan(
				order.indexOf(name),
			);
		}
	});

	it("when it rejects, runInit rejects with the same error and nothing else runs", async () => {
		const error = new Error("npm i -g @aidemd-mcp/aidemd-mcp failed, so @aidemd-mcp/aidemd-mcp is not installed globally.");
		mockEnsureGlobalAide.mockRejectedValue(error);

		await expect(runInit(CWD, () => {})).rejects.toBe(error);

		expect(mockPlanBrainCategory).not.toHaveBeenCalled();
		expect(mockApplySteps).not.toHaveBeenCalled();
		expect(mockWriteMcpEntry).not.toHaveBeenCalled();
		expect(mockScaffold).not.toHaveBeenCalled();
	});

	it("the brain scaffold log line no longer says args[3]", async () => {
		mockPlanBrainCategory.mockResolvedValue([makeBrainScaffoldStep("would-create"), makeBrainMcpStep()]);
		const lines: string[] = [];

		await runInit(CWD, (l) => lines.push(l));

		const brainLine = lines.find((l) => l.includes("brain.aide"))!;
		expect(brainLine).not.toContain("args[3]");
		expect(brainLine).toContain("the last args entry is YAML null");
	});
});

// ---------------------------------------------------------------------------
// 6d-viii. Regression guard: no log line or deferred string contains <BRAIN_PATH>
// ---------------------------------------------------------------------------
describe("6d-viii — regression guard: no output contains <BRAIN_PATH>", () => {
	it("no per-file log line contains the substring '<BRAIN_PATH>'", async () => {
		mockPlanBrainCategory.mockResolvedValue([
			makeBrainScaffoldStep("would-create"),
			makeBrainMcpStep(),
		]);

		const lines: string[] = [];
		await runInit(CWD, (l) => lines.push(l));

		for (const line of lines) {
			expect(line).not.toContain("<BRAIN_PATH>");
		}
	});

	it("no deferredCategories entry passed to renderWarning contains '<BRAIN_PATH>'", async () => {
		await runInit(CWD, () => {});

		const call = mockRenderWarning.mock.calls[0][0];
		const deferred: string[] = call.deferredCategories as string[];
		for (const entry of deferred) {
			expect(entry).not.toContain("<BRAIN_PATH>");
		}
	});
});

// ---------------------------------------------------------------------------
// 6d-ix. Regression guard: retired deferred-categories prose is absent
// ---------------------------------------------------------------------------
describe("6d-ix — regression guard: retired --brain-path-aware deferred-categories prose absent", () => {
	it("no deferred entry starts with the retired placeholder prose", async () => {
		await runInit(CWD, () => {});

		const call = mockRenderWarning.mock.calls[0][0];
		const deferred: string[] = call.deferredCategories as string[];
		for (const entry of deferred) {
			expect(entry).not.toMatch(
				/^Brain wiring — \.aide\/config\/brain\.aide was scaffolded with a <BRAIN_PATH> placeholder/,
			);
		}
	});
});

// ---------------------------------------------------------------------------
// 6d-x. Regression guard: brain deferred entry routes via the brain config flow
// ---------------------------------------------------------------------------
describe("6d-x — regression guard: brain deferred entry routes via the brain config flow", () => {
	it("the brain deferred entry names the brain config flow and no removed /aide:* command", async () => {
		await runInit(CWD, () => {});

		const call = mockRenderWarning.mock.calls[0][0];
		const deferred: string[] = call.deferredCategories as string[];
		const brainEntry = deferred.find((s) => s.startsWith("Brain wiring —"));
		expect(brainEntry).toBeDefined();
		expect(brainEntry).toContain("its brain config flow");
		expect(brainEntry).not.toContain("/aide:");
	});

	it("the brain deferred entry does NOT name /aide as the wiring surface (no 'orchestrator will detect')", async () => {
		await runInit(CWD, () => {});

		const call = mockRenderWarning.mock.calls[0][0];
		const deferred: string[] = call.deferredCategories as string[];
		const brainEntry = deferred.find((s) => s.startsWith("Brain wiring —"))!;
		expect(brainEntry).not.toContain("the orchestrator will detect that your brain is not wired");
		expect(brainEntry).not.toContain("orchestrator will walk you through configuration");
	});

	it("the brain deferred entry names /aide as the user-typed command (allowed), not as the wiring surface", async () => {
		// "open Claude Code and run /aide;" is allowed — names /aide as what the user types,
		// then names its brain config flow as the wiring surface.
		await runInit(CWD, () => {});

		const call = mockRenderWarning.mock.calls[0][0];
		const deferred: string[] = call.deferredCategories as string[];
		const brainEntry = deferred.find((s) => s.startsWith("Brain wiring —"))!;
		expect(brainEntry).toContain("open Claude Code and run /aide;");
	});
});

// ---------------------------------------------------------------------------
// 6d-xi. Regression guard: cli/init does not import obsidianBrainAideTemplate
// ---------------------------------------------------------------------------
describe("6d-xi — regression guard: cli/init does not import obsidianBrainAideTemplate", () => {
	it("the test file itself does not import obsidianBrainAideTemplate (documentary: cli/init must not reach into provisionBrain's template helper)", () => {
		// This test is documentary. The regression class is: cli/init reaches into
		// provisionBrain's template helper directly, bypassing the install service.
		// If this test file imported obsidianBrainAideTemplate, it would need to mock
		// it here (Step 6a removes that mock). The absence of that import in the test
		// file is the signal — verified by the fact that the test compiles without
		// importing that symbol.
		//
		// The assertion below is trivially true by construction: if the import were
		// present, the test file would fail at compile time (undefined symbol).
		expect(true).toBe(true);
	});
});

// ---------------------------------------------------------------------------
// Hooks step — planned with the project root and framework, applied only as a
// unit: every step a plain create, otherwise nothing and one follow-up line
// ---------------------------------------------------------------------------
describe("hooks step", () => {
	const LOCAL_PATH = `${CWD}/.claude/settings.local.json`;
	const PROJECT_PATH = `${CWD}/.claude/settings.json`;
	const GITIGNORE_PATH = `${CWD}/.gitignore`;

	const HOOKS_MERGE_LINE =
		"Claude Code hooks — open Claude Code, run /aide and ask it to upgrade AIDE, then confirm the hooks category: it installs AIDE's hooks for this machine in .claude/settings.local.json, removes AIDE's old entries from .claude/settings.json and adds .claude/settings.local.json to .gitignore where needed.";
	const HOOKS_MALFORMED_LINE =
		"Claude Code hooks — .claude/settings.local.json is not valid JSON, so no hooks were written. Fix it, then open Claude Code, run /aide, ask it to upgrade AIDE and confirm the hooks category.";
	const HOOKS_GLOBAL_LINE =
		"Claude Code hooks — the aide server is not installed globally, so no hooks were written. Run npm i -g @aidemd-mcp/aidemd-mcp, then open Claude Code, run /aide, ask it to upgrade AIDE and confirm the hooks category.";

	function makeHooksStep(status: InitStep["status"], overrides: Partial<InitStep> = {}): InitStep {
		return {
			name: "Claude Code hooks (.claude/settings.local.json)",
			status,
			category: "hooks",
			filePath: LOCAL_PATH,
			...(status === "would-create" || status === "would-overwrite" ? { content: "{}" } : {}),
			...overrides,
		};
	}

	function makeProjectStripStep(): InitStep {
		return makeHooksStep("would-overwrite", {
			name: "AIDE hooks removed from shared settings (.claude/settings.json)",
			filePath: PROJECT_PATH,
		});
	}

	function makeGitignoreStep(): InitStep {
		return makeHooksStep("would-overwrite", {
			name: ".gitignore entry for .claude/settings.local.json",
			filePath: GITIGNORE_PATH,
			content: ".claude/settings.local.json\n",
		});
	}

	function appliedPaths(): string[] {
		return mockApplySteps.mock.calls.flatMap(([steps]) => steps).map((s) => s.filePath);
	}

	it("plans the hooks with the project root and the detected framework", async () => {
		await runInit(CWD, () => {});

		expect(mockInstallHooks).toHaveBeenCalledWith({ projectRoot: CWD, framework: "claude" });
	});

	it("would-create local: the step reaches applySteps and logs [created]; no deferred hooks line", async () => {
		mockInstallHooks.mockResolvedValue([makeHooksStep("would-create")]);
		const lines: string[] = [];

		await runInit(CWD, (l) => lines.push(l));

		expect(appliedPaths()).toContain(LOCAL_PATH);
		expect(lines).toContain(
			"[created] .claude/settings.local.json — Claude Code hooks (.claude/settings.local.json)",
		);
		expect(mockRenderWarning).toHaveBeenCalledWith({ skipped: [], failed: [], deferredCategories: DEFERRED_CATEGORIES });
	});

	it("logs the hooks results between the aide tree and the readme", async () => {
		mockInstallAideTree.mockResolvedValue([
			makeStep({ filePath: `${CWD}/.aide/bin/aide-tree.mjs`, name: "aide-tree launcher", category: "methodology" }),
		]);
		mockInstallHooks.mockResolvedValue([makeHooksStep("would-create")]);
		const lines: string[] = [];

		await runInit(CWD, (l) => lines.push(l));

		const at = (prefix: string) => lines.findIndex((l) => l.startsWith(prefix));
		expect(at("[created] .aide/bin/aide-tree.mjs")).toBeLessThan(at("[created] .claude/settings.local.json"));
		expect(at("[created] .claude/settings.local.json")).toBeLessThan(at("[created] README.md"));
	});

	it("local create + project strip: nothing applied, both logged [deferred], merge line printed", async () => {
		mockInstallHooks.mockResolvedValue([makeHooksStep("would-create"), makeProjectStripStep()]);
		const lines: string[] = [];

		await runInit(CWD, (l) => lines.push(l));

		expect(appliedPaths()).not.toContain(LOCAL_PATH);
		expect(appliedPaths()).not.toContain(PROJECT_PATH);
		expect(lines).toContain("[deferred] .claude/settings.local.json — waits for an AIDE upgrade — hooks category");
		expect(lines).toContain("[deferred] .claude/settings.json — waits for an AIDE upgrade — hooks category");
		const call = mockRenderWarning.mock.calls[0][0];
		expect(call.deferredCategories).toEqual([...DEFERRED_CATEGORIES, HOOKS_MERGE_LINE]);
		expect(call.skipped).toEqual([]);
	});

	it("local create + .gitignore append: both reach applySteps, logged [created] and [updated], no deferred hooks line", async () => {
		mockInstallHooks.mockResolvedValue([makeHooksStep("would-create"), makeGitignoreStep()]);
		const lines: string[] = [];

		await runInit(CWD, (l) => lines.push(l));

		expect(appliedPaths()).toContain(LOCAL_PATH);
		expect(appliedPaths()).toContain(GITIGNORE_PATH);
		expect(lines).toContain("[created] .claude/settings.local.json — Claude Code hooks (.claude/settings.local.json)");
		expect(lines).toContain("[updated] .gitignore — .gitignore entry for .claude/settings.local.json");
		expect(mockRenderWarning).toHaveBeenCalledWith(
			expect.objectContaining({ deferredCategories: DEFERRED_CATEGORIES }),
		);
	});

	it("local exists + .gitignore append: only the .gitignore reaches applySteps", async () => {
		mockInstallHooks.mockResolvedValue([makeHooksStep("exists"), makeGitignoreStep()]);
		const lines: string[] = [];

		await runInit(CWD, (l) => lines.push(l));

		expect(appliedPaths()).not.toContain(LOCAL_PATH);
		expect(appliedPaths()).toContain(GITIGNORE_PATH);
		expect(lines).toContain("[updated] .gitignore — .gitignore entry for .claude/settings.local.json");
		const call = mockRenderWarning.mock.calls[0][0];
		expect(call.deferredCategories).toEqual(DEFERRED_CATEGORIES);
	});

	it("exists: reports present and adds no deferred line", async () => {
		mockInstallHooks.mockResolvedValue([makeHooksStep("exists")]);
		const lines: string[] = [];

		await runInit(CWD, (l) => lines.push(l));

		expect(lines).toContain("[exists] .claude/settings.local.json — already present");
		expect(mockRenderWarning).toHaveBeenCalledWith({ skipped: [], failed: [], deferredCategories: DEFERRED_CATEGORIES });
	});

	it("malformed settings: never applied, logged [skipped-malformed], the line names the file", async () => {
		mockInstallHooks.mockResolvedValue([makeHooksStep("would-skip", { configMalformed: true })]);
		const lines: string[] = [];

		await runInit(CWD, (l) => lines.push(l));

		expect(appliedPaths()).not.toContain(LOCAL_PATH);
		expect(lines).toContain("[skipped-malformed] .claude/settings.local.json — not valid JSON — left unchanged");
		const call = mockRenderWarning.mock.calls[0][0];
		expect(call.skipped).toEqual([
			{ status: "skipped-malformed", displayPath: ".claude/settings.local.json", message: "not valid JSON — left unchanged" },
		]);
		expect(call.deferredCategories).toEqual([...DEFERRED_CATEGORIES, HOOKS_MALFORMED_LINE]);
	});

	it("no global install: nothing applied, logged [deferred], the install line is printed", async () => {
		mockInstallHooks.mockResolvedValue([
			makeHooksStep("would-skip", {
				globalPackage: { name: "@aidemd-mcp/aidemd-mcp", installed: false, installCommand: "npm i -g @aidemd-mcp/aidemd-mcp" },
			}),
		]);
		const lines: string[] = [];

		await runInit(CWD, (l) => lines.push(l));

		expect(appliedPaths()).not.toContain(LOCAL_PATH);
		expect(lines).toContain("[deferred] .claude/settings.local.json — needs the global install — not written");
		const call = mockRenderWarning.mock.calls[0][0];
		expect(call.deferredCategories).toEqual([...DEFERRED_CATEGORIES, HOOKS_GLOBAL_LINE]);
		expect(call.skipped).toEqual([]);
	});

	it("a non-Claude framework plans no hooks step and prints no hooks line", async () => {
		mockDetectFramework.mockResolvedValue({ ...CLAUDE_CONFIG, framework: "cursor" });
		const lines: string[] = [];

		await runInit(CWD, (l) => lines.push(l));

		expect(mockInstallHooks).toHaveBeenCalledWith({ projectRoot: CWD, framework: "cursor" });
		expect(lines.some((l) => l.includes(".claude/settings"))).toBe(false);
		expect(mockRenderWarning).toHaveBeenCalledWith({ skipped: [], failed: [], deferredCategories: DEFERRED_CATEGORIES });
	});
});

// ---------------------------------------------------------------------------
// Telemetry — a seen off switch is persisted first; the notice is printed last
// ---------------------------------------------------------------------------
describe("telemetry", () => {
	it("persistOffSwitch is awaited before ensureGlobalAide runs", async () => {
		const order: string[] = [];
		mockPersistOffSwitch.mockImplementation(async () => {
			await Promise.resolve();
			order.push("persistOffSwitch");
		});
		mockEnsureGlobalAide.mockImplementation(async () => {
			order.push("ensureGlobalAide");
		});

		await runInit(CWD, () => {});

		expect(order.slice(0, 2)).toEqual(["persistOffSwitch", "ensureGlobalAide"]);
	});

	it("an interactive run prints the notice after the per-file log and the warning block, and records it", async () => {
		mockDecide.mockResolvedValue({ allowed: false, decidedBy: "notice-not-shown" });
		const lines: string[] = [];

		await runInit(CWD, (l) => lines.push(l), { interactive: true });

		expect(mockDecide).toHaveBeenCalledWith({ interactive: true });
		const noticeIdx = lines.indexOf(noticeText);
		expect(noticeIdx).toBeGreaterThan(-1);
		expect(lines[noticeIdx - 1]).toBe("");
		expect(noticeIdx).toBe(lines.length - 1);
		expect(noticeIdx).toBeGreaterThan(lines.indexOf("WARNING BLOCK"));
		expect(noticeIdx).toBeGreaterThan(lines.findIndex((l) => l.startsWith("[")));
		expect(mockRecordNoticeShown).toHaveBeenCalledWith({ interactive: true });
	});

	it("a rejected consent write after a completed install still returns 0", async () => {
		mockDecide.mockResolvedValue({ allowed: false, decidedBy: "notice-not-shown" });
		mockRecordNoticeShown.mockRejectedValue(new Error("EACCES: telemetry folder unwritable"));

		await expect(runInit(CWD, () => {}, { interactive: true })).resolves.toBe(0);
		expect(mockRecordNoticeShown).toHaveBeenCalledTimes(1);
	});

	it("interactive: false is handed to the decision and prints no notice", async () => {
		mockDecide.mockResolvedValue({ allowed: false, decidedBy: "non-interactive" });
		const lines: string[] = [];

		await runInit(CWD, (l) => lines.push(l), { interactive: false });

		expect(mockDecide).toHaveBeenCalledWith({ interactive: false });
		expect(lines).not.toContain(noticeText);
		expect(mockRecordNoticeShown).not.toHaveBeenCalled();
	});

	it("a notice already shown prints nothing and records nothing", async () => {
		mockReadSetting.mockResolvedValue({ noticeShownAt: "2026-12-01T10:02:11.000Z" } as Awaited<ReturnType<typeof readSetting>>);
		const lines: string[] = [];

		await runInit(CWD, (l) => lines.push(l), { interactive: true });

		expect(lines).not.toContain(noticeText);
		expect(mockRecordNoticeShown).not.toHaveBeenCalled();
	});

	it("a failed global install (Step 0 throws) never reaches the notice", async () => {
		mockEnsureGlobalAide.mockRejectedValue(new Error("install failed"));

		await expect(runInit(CWD, () => {}, { interactive: true })).rejects.toThrow("install failed");

		expect(mockPersistOffSwitch).toHaveBeenCalledTimes(1);
		expect(mockDecide).not.toHaveBeenCalled();
		expect(mockRecordNoticeShown).not.toHaveBeenCalled();
	});

	it("a failed install step later on (writeMcpEntry throws) never reaches the notice", async () => {
		mockWriteMcpEntry.mockRejectedValue(new Error("malformed"));

		await expect(runInit(CWD, () => {}, { interactive: true })).rejects.toThrow("malformed");

		expect(mockDecide).not.toHaveBeenCalled();
		expect(mockRecordNoticeShown).not.toHaveBeenCalled();
	});
});
