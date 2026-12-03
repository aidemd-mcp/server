import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { mkdtemp, rm } from "node:fs/promises";
import { join } from "node:path";
import { tmpdir } from "node:os";
import brainContract from "@/service/brainContract/index.js";
import aidePackage from "@/service/install/shared/aidePackage/index.js";
import type {
	BrainSectionField,
	FrameworkConfig,
	ParseBrainAideResult,
	UpgradeCategoryResult,
	UpgradeResult,
} from "@/types/index.js";

// ── Module mocks ─────────────────────────────────────────────────────────────

vi.mock("@/service/install/detectFramework/index.js");
vi.mock("@/service/install/initContent/index.js");
vi.mock("./compareFile/index.js");
vi.mock("./spliceStub/index.js");
vi.mock("./buildVersionsMeta/index.js");
vi.mock("./checkMcpConfig/index.js");
vi.mock("./checkIdeConfig/index.js");
vi.mock("./checkHooksConfig/index.js");
vi.mock("./checkReference/index.js");
vi.mock("./checkAideTree/index.js");
vi.mock("./checkRetiredFiles/index.js");
vi.mock("@/service/install/scaffoldReadme/index.js");
// Only the default export (file IO) is mocked; parseBrainAideFromString stays real because
// readBrainMigrationNotice parses the bundled template with it.
vi.mock("@/service/parseBrainAide/index.js", async (importOriginal) => ({
	...(await importOriginal<typeof import("@/service/parseBrainAide/index.js")>()),
	default: vi.fn(),
}));

import detectFramework from "@/service/install/detectFramework/index.js";
import { readCanonicalDoc, listMethodologyDocs, listAgents, listSkills } from "@/service/install/initContent/index.js";
import compareFile from "./compareFile/index.js";
import spliceStub from "./spliceStub/index.js";
import readVersionsManifest from "./buildVersionsMeta/index.js";
import checkMcpConfig from "./checkMcpConfig/index.js";
import { checkZedConfig, checkVscodeExtension } from "./checkIdeConfig/index.js";
import checkHooksConfig from "./checkHooksConfig/index.js";
import checkReference from "./checkReference/index.js";
import checkAideTree from "./checkAideTree/index.js";
import checkRetiredFiles from "./checkRetiredFiles/index.js";
import scaffoldReadme from "@/service/install/scaffoldReadme/index.js";
import parseBrainAide from "@/service/parseBrainAide/index.js";
import upgrade, { UpgradeInput } from "./index.js";

// ── Helpers ───────────────────────────────────────────────────────────────────

const CLAUDE_CONFIG: FrameworkConfig = {
	framework: "claude",
	configPath: "CLAUDE.md",
	commandDir: ".claude/commands",
	mcpConfigPath: ".mcp.json",
	docHubDir: ".aide/docs",
	agentDir: ".claude/agents",
	skillDir: ".claude/skills",
};

const CURSOR_CONFIG: FrameworkConfig = {
	framework: "cursor",
	configPath: ".cursorrules",
	commandDir: ".cursor/commands",
	mcpConfigPath: ".cursor/mcp.json",
	docHubDir: ".aide/docs",
	agentDir: ".cursor/agents",
	skillDir: ".cursor/skills",
};

const MOCK_METHODOLOGY_DOCS = [
	{ canonical: "aide-spec" as const, hostFilename: "aide-spec.md" },
	{ canonical: "aide-template" as const, hostFilename: "aide-template.md" },
];

let tempDir: string;

beforeEach(async () => {
	tempDir = await mkdtemp(join(tmpdir(), "aide-upgrade-"));
	vi.resetAllMocks();
});

afterEach(async () => {
	await rm(tempDir, { recursive: true, force: true });
});

/** Builds an `ok` ParseBrainAideResult carrying every contract field, so the fixture tracks the contract. */
function makeOkBrain(): ParseBrainAideResult {
	const sections = Object.fromEntries(
		brainContract.map((entry) => [entry.field, `body of ${entry.marker}`]),
	) as Record<BrainSectionField, string>;
	return { kind: "ok", name: "obsidian", mcpServerConfig: { command: "x", args: [] }, ...sections };
}

// ── Shared mock wiring ─────────────────────────────────────────────────────────

function wireDefaultMocks(config: FrameworkConfig = CLAUDE_CONFIG) {
	vi.mocked(detectFramework).mockResolvedValue(config);
	vi.mocked(listMethodologyDocs).mockReturnValue(MOCK_METHODOLOGY_DOCS);
	vi.mocked(listAgents).mockReturnValue([]);
	vi.mocked(listSkills).mockReturnValue([]);
	vi.mocked(readCanonicalDoc).mockReturnValue("canonical content");
	vi.mocked(readVersionsManifest).mockReturnValue({
		"aide-spec": { publishedAt: "2026-04-11T14:30:00+00:00", sourceCommit: "abc1234", previousCommit: "def5678" },
		"aide-template": { publishedAt: "2026-03-15T09:00:00+00:00", sourceCommit: "b2c3d4e" },
	});

	// Default: all matching
	vi.mocked(spliceStub).mockResolvedValue({
		name: "Methodology pointer",
		filePath: join(tempDir, "CLAUDE.md"),
		status: "matches",
		category: "pointer-stub",
	});
	vi.mocked(compareFile).mockResolvedValue("matches");
	vi.mocked(checkMcpConfig).mockResolvedValue({
		name: "MCP config",
		filePath: join(tempDir, ".mcp.json"),
		status: "matches",
		category: "mcp",
	});
	vi.mocked(checkZedConfig).mockResolvedValue({
		name: "Zed config",
		filePath: join(tempDir, ".zed", "settings.json"),
		status: "matches",
		category: "ide",
	});
	vi.mocked(checkVscodeExtension).mockResolvedValue({
		name: "VS Code extension",
		filePath: "/path/to/aide-markdown-0.0.1.vsix",
		status: "matches",
		category: "ide",
	});
	vi.mocked(scaffoldReadme).mockResolvedValue({
		name: "README badge",
		filePath: join(tempDir, "README.md"),
		status: "exists",
		category: "readme",
	});
	vi.mocked(parseBrainAide).mockResolvedValue(makeOkBrain());
	vi.mocked(checkHooksConfig).mockResolvedValue([
		{
			name: "Claude Code hooks",
			filePath: join(tempDir, ".claude", "settings.local.json"),
			status: "matches",
			category: "hooks",
		},
	]);
	vi.mocked(checkRetiredFiles).mockResolvedValue([]);
	vi.mocked(checkAideTree).mockResolvedValue({
		name: ".aide/bin/aide-tree.mjs",
		filePath: join(tempDir, ".aide", "bin", "aide-tree.mjs"),
		status: "matches",
		category: "methodology-docs",
	});
	vi.mocked(checkReference).mockResolvedValue([
		{
			name: ".aide/reference/tools/index.md",
			filePath: join(tempDir, ".aide", "reference", "tools", "index.md"),
			status: "matches",
			category: "reference",
		},
	]);
}

// Helper: find a category result by name
function findCategory(result: UpgradeResult, category: string) {
	return result.categories.find((c) => c.category === category);
}

// ── Tests ─────────────────────────────────────────────────────────────────────

describe("upgrade", () => {
	// ── Test 1: All matching → all category summaries have 0 diffs ──────────
	it("returns all-matching summaries when every artifact matches", async () => {
		wireDefaultMocks();

		const result = await upgrade(tempDir);

		expect(result.framework).toBe("claude");
		expect(result.categories).toHaveLength(12);

		for (const cat of result.categories) {
			expect(cat.summary.differs).toBe(0);
			expect(cat.summary.missing).toBe(0);
		}
	});

	// ── Test 2: Some drifted docs → methodology-docs category reports it ────
	it("reports differs in methodology-docs category when docs have drifted", async () => {
		wireDefaultMocks();

		// First doc differs, second matches, versions match
		vi.mocked(compareFile)
			.mockResolvedValueOnce("differs")   // aide-spec.md
			.mockResolvedValueOnce("matches")   // aide-template.md
			.mockResolvedValueOnce("matches");  // versions.json

		const result = await upgrade(tempDir);

		const docsCat = findCategory(result, "methodology-docs");
		expect(docsCat).toBeDefined();
		expect(docsCat!.summary.differs).toBe(1);
		expect(docsCat!.summary.matches).toBe(2); // aide-template.md and the launcher

		// The differing file has canonicalContent populated
		const differingFile = docsCat!.files.find((f) => f.status === "differs");
		expect(differingFile?.canonicalContent).toBe("canonical content");

		// Other categories should still report all matching
		const agentsCat = findCategory(result, "agents");
		expect(agentsCat!.summary.differs).toBe(0);
	});

	// ── Test 3: MCP config malformed → mcp category reports malformed ────────
	it("reports malformed status when MCP config cannot be parsed", async () => {
		wireDefaultMocks();
		vi.mocked(checkMcpConfig).mockResolvedValue({
			name: "MCP config",
			filePath: join(tempDir, ".mcp.json"),
			status: "malformed",
			category: "mcp",
		});

		const result = await upgrade(tempDir);

		const mcpCat = findCategory(result, "mcp");
		expect(mcpCat).toBeDefined();
		expect(mcpCat!.files[0].status).toBe("malformed");
		expect(mcpCat!.files[0].prescription).toBeUndefined();
	});

	// ── Test 4: MCP config differs → prescription carried on the result ──────
	it("includes prescription in mcp category when aide entry differs", async () => {
		wireDefaultMocks();
		const prescription = { key: "aide", entry: { command: "npx", args: [aidePackage.name] } };
		vi.mocked(checkMcpConfig).mockResolvedValue({
			name: "MCP config",
			filePath: join(tempDir, ".mcp.json"),
			status: "differs",
			category: "mcp",
			prescription,
		});

		const result = await upgrade(tempDir);

		const mcpCat = findCategory(result, "mcp");
		expect(mcpCat!.files[0].status).toBe("differs");
		expect(mcpCat!.files[0].prescription).toEqual(prescription);
	});

	// ── Test 5: Missing files → status 'missing' with canonicalContent ───────
	it("populates canonicalContent for missing files", async () => {
		wireDefaultMocks();

		vi.mocked(compareFile)
			.mockResolvedValueOnce("missing")   // aide-spec.md
			.mockResolvedValueOnce("matches")   // aide-template.md
			.mockResolvedValueOnce("matches");  // versions.json

		const result = await upgrade(tempDir);

		const docsCat = findCategory(result, "methodology-docs");
		const missingFile = docsCat!.files.find((f) => f.status === "missing");
		expect(missingFile).toBeDefined();
		expect(missingFile!.canonicalContent).toBe("canonical content");
	});

	// ── Test 6: Each file lands in the correct category ─────────────────────
	it("groups files into correct categories", async () => {
		wireDefaultMocks();

		const result = await upgrade(tempDir);

		const categories = result.categories.map((c) => c.category);
		expect(categories).toContain("pointer-stub");
		expect(categories).toContain("methodology-docs");
		expect(categories).toContain("version-metadata");
		expect(categories).toContain("reference");
		expect(categories).toContain("agents");
		expect(categories).toContain("skills");
		expect(categories).toContain("retired");
		expect(categories).not.toContain("commands");
		expect(categories[categories.indexOf("skills") + 1]).toBe("retired");
		expect(categories).toContain("mcp");
		expect(categories).toContain("ide");

		// methodology-docs should have 3 entries (MOCK_METHODOLOGY_DOCS plus the aide-tree launcher)
		const docsCat = findCategory(result, "methodology-docs");
		expect(docsCat!.files).toHaveLength(3);

		// pointer-stub should have exactly 1 entry
		const stubCat = findCategory(result, "pointer-stub");
		expect(stubCat!.files).toHaveLength(1);

		// version-metadata should have exactly 1 entry (versions.json)
		const versionCat = findCategory(result, "version-metadata");
		expect(versionCat!.files).toHaveLength(1);
		expect(versionCat!.files[0].name).toContain("versions.json");

		// retired is empty when checkRetiredFiles finds nothing on disk
		const retiredCat = findCategory(result, "retired");
		expect(retiredCat!.files).toHaveLength(0);

		// ide should have 1 entry (zed only — vscode extension not yet built)
		const ideCat = findCategory(result, "ide");
		expect(ideCat!.files).toHaveLength(1);

		// brain category must be present with exactly one file
		expect(categories).toContain("brain");
		const brainCat = findCategory(result, "brain");
		expect(brainCat!.files).toHaveLength(1);
		expect(brainCat!.files[0].name).toBe(".aide/config/brain.aide");
		expect(brainCat!.summary.total).toBe(1);
	});

	// ── Test 7: Framework override forwarded to detectFramework ─────────────
	it("forwards framework override to detectFramework", async () => {
		wireDefaultMocks(CURSOR_CONFIG);
		vi.mocked(detectFramework).mockResolvedValue(CURSOR_CONFIG);

		const result = await upgrade(tempDir, "cursor");

		expect(result.framework).toBe("cursor");
		expect(vi.mocked(detectFramework)).toHaveBeenCalledWith(
			expect.any(String),
			"cursor",
		);
	});

	// ── Test 8: No prose in result — structured data only ───────────────────
	it("returns structured UpgradeResult, not a string", async () => {
		wireDefaultMocks();

		const result = await upgrade(tempDir);

		// Must be a proper object with the expected shape
		expect(typeof result).toBe("object");
		expect(result).toHaveProperty("framework");
		expect(result).toHaveProperty("categories");
		expect(Array.isArray(result.categories)).toBe(true);
	});

	// ── Test 9: Summary counts are computed correctly ────────────────────────
	it("computes summary totals accurately across all statuses", async () => {
		wireDefaultMocks();

		vi.mocked(compareFile)
			.mockResolvedValueOnce("differs")   // aide-spec.md
			.mockResolvedValueOnce("missing")   // aide-template.md
			.mockResolvedValueOnce("matches");  // versions.json

		const result = await upgrade(tempDir);

		const docsCat = findCategory(result, "methodology-docs");
		expect(docsCat!.summary.total).toBe(3); // two docs plus the launcher
		expect(docsCat!.summary.differs).toBe(1);
		expect(docsCat!.summary.missing).toBe(1);
		expect(docsCat!.summary.matches).toBe(1); // the launcher
	});

	// ── Test 10: Matches do not carry canonicalContent ───────────────────────
	it("omits canonicalContent for matching files", async () => {
		wireDefaultMocks();

		const result = await upgrade(tempDir);

		for (const cat of result.categories) {
			for (const file of cat.files) {
				if (file.status === "matches") {
					expect(file.canonicalContent).toBeUndefined();
				}
			}
		}
	});

	// ── Test 11 (5d): Brain matches when brain.aide is well-formed ───────────
	it("reports matches in brain category when brain.aide is well-formed", async () => {
		wireDefaultMocks();

		const result = await upgrade(tempDir);

		const brainCat = findCategory(result, "brain");
		expect(brainCat).toBeDefined();
		expect(brainCat!.files[0].status).toBe("matches");
		expect(brainCat!.summary.matches).toBe(1);
	});

	// ── Test 12 (5e): Brain missing when brain.aide is absent ────────────────
	it("reports missing in brain category when brain.aide is absent", async () => {
		wireDefaultMocks();
		vi.mocked(parseBrainAide).mockResolvedValue({ kind: "missing" });

		const result = await upgrade(tempDir);

		const brainCat = findCategory(result, "brain");
		expect(brainCat).toBeDefined();
		expect(brainCat!.files[0].status).toBe("missing");
		expect(brainCat!.summary.missing).toBe(1);
		expect(brainCat!.files[0].canonicalContent).toBeUndefined();
	});

	// ── Test 13 (5f): Brain malformed when frontmatter fails to parse ─────────
	it("reports malformed in brain category when frontmatter fails to parse", async () => {
		wireDefaultMocks();
		vi.mocked(parseBrainAide).mockResolvedValue({
			kind: "malformed-frontmatter",
			reason: "name is required and must be a non-empty string",
		});

		const result = await upgrade(tempDir);

		const brainCat = findCategory(result, "brain");
		expect(brainCat).toBeDefined();
		expect(brainCat!.files[0].status).toBe("malformed");
		expect(brainCat!.files[0].canonicalContent).toBeUndefined();
	});

	// ── Test 14 (5g): Brain malformed when body markers are malformed ─────────
	it("reports malformed in brain category when body markers are malformed", async () => {
		wireDefaultMocks();
		vi.mocked(parseBrainAide).mockResolvedValue({
			kind: "malformed-body",
			reason: "missing markers: <!-- aide-prose-start -->, <!-- aide-prose-end -->",
		});

		const result = await upgrade(tempDir);

		const brainCat = findCategory(result, "brain");
		expect(brainCat).toBeDefined();
		expect(brainCat!.files[0].status).toBe("malformed");
		expect(brainCat!.files[0].canonicalContent).toBeUndefined();
	});

	// ── Test 15 (5h): Brain category never sets prescription or canonicalContent
	it("brain category never sets prescription or canonicalContent", async () => {
		wireDefaultMocks();

		const result = await upgrade(tempDir);

		const brainCat = findCategory(result, "brain");
		expect(brainCat).toBeDefined();
		expect(brainCat!.files[0].prescription).toBeUndefined();
		expect(brainCat!.files[0].canonicalContent).toBeUndefined();
	});

	// ── Test 16: Brain behind → differs with missingSections, counted in summary ─
	it("reports differs with missingSections in brain category when brain.aide is behind", async () => {
		wireDefaultMocks();
		vi.mocked(parseBrainAide).mockResolvedValue({
			kind: "missing-sections",
			name: "obsidian",
			mcpServerConfig: { command: "x", args: [] },
			present: {},
			sections: ["kanban-index", "kanban-create"],
		});

		const result = await upgrade(tempDir);

		const brainCat = findCategory(result, "brain");
		expect(brainCat).toBeDefined();
		expect(brainCat!.files[0].status).toBe("differs");
		expect(brainCat!.files[0].missingSections).toEqual(["kanban-index", "kanban-create"]);
		expect(brainCat!.files[0].canonicalContent).toBeUndefined();
		expect(brainCat!.files[0].prescription).toBeUndefined();
		expect(brainCat!.summary.differs).toBe(1);
	});

	// ── Agents in a subfolder outside aide/ (the board agent) ────────────────
	it("reports a missing board agent under kanban/ alongside a matching aide agent", async () => {
		wireDefaultMocks();
		vi.mocked(listAgents).mockReturnValue([
			{ canonical: "agents/aide/aide-architect", hostFilename: "aide/aide-architect.md" },
			{ canonical: "agents/kanban/kanban-maintainer", hostFilename: "kanban/kanban-maintainer.md" },
		] as ReturnType<typeof listAgents>);
		const boardAgentPath = join(tempDir, ".claude/agents", "kanban", "kanban-maintainer.md");
		vi.mocked(compareFile).mockImplementation(async (hostPath) =>
			hostPath === boardAgentPath ? "missing" : "matches",
		);

		const result = await upgrade(tempDir);

		const agentsCat = findCategory(result, "agents");
		expect(agentsCat).toBeDefined();
		expect(agentsCat!.files).toHaveLength(2);

		const architect = agentsCat!.files.find((f) => f.name === "agents/aide/aide-architect.md");
		expect(architect?.status).toBe("matches");
		expect(architect?.canonicalContent).toBeUndefined();

		const boardAgent = agentsCat!.files.find((f) => f.name === "agents/kanban/kanban-maintainer.md");
		expect(boardAgent?.filePath).toBe(boardAgentPath);
		expect(boardAgent?.status).toBe("missing");
		expect(boardAgent?.canonicalContent).toBe("canonical content");
	});
});

describe("upgrade — response shaping (server-handler logic)", () => {
	/** Simulate the server handler's summary stripping. */
	function stripCanonicalContent(result: UpgradeResult): UpgradeResult {
		return {
			...result,
			categories: result.categories.map((cat) => ({
				...cat,
				files: cat.files.map(({ canonicalContent: _content, ...rest }) => rest),
			})),
		};
	}

	/** Simulate the server handler's category filtering. */
	function filterCategory(result: UpgradeResult, category: string): UpgradeResult {
		return {
			...result,
			categories: result.categories.filter((c) => c.category === category),
		};
	}

	it("summary mode: no files carry canonicalContent field", async () => {
		wireDefaultMocks();
		// Force at least one differs so canonicalContent would exist
		vi.mocked(compareFile)
			.mockResolvedValueOnce("differs")
			.mockResolvedValueOnce("differs")
			.mockResolvedValueOnce("differs");

		const result = await upgrade(tempDir);
		const stripped = stripCanonicalContent(result);

		for (const cat of stripped.categories) {
			for (const file of cat.files) {
				expect(file).not.toHaveProperty("canonicalContent");
			}
		}
	});

	it("summary mode: preserves metadata and summary counts", async () => {
		wireDefaultMocks();
		const result = await upgrade(tempDir);
		const stripped = stripCanonicalContent(result);

		expect(stripped.categories.length).toBe(result.categories.length);
		for (let i = 0; i < stripped.categories.length; i++) {
			expect(stripped.categories[i].category).toBe(result.categories[i].category);
			expect(stripped.categories[i].summary).toEqual(result.categories[i].summary);
			expect(stripped.categories[i].files.length).toBe(result.categories[i].files.length);
		}
	});

	it("category filter: returns only the specified category", async () => {
		wireDefaultMocks();
		const result = await upgrade(tempDir);
		const filtered = filterCategory(result, "retired");

		expect(filtered.categories.length).toBe(1);
		expect(filtered.categories[0].category).toBe("retired");
	});

	it("category filter: retains canonicalContent on differing files", async () => {
		wireDefaultMocks();
		vi.mocked(compareFile)
			.mockResolvedValueOnce("differs")   // aide-spec.md
			.mockResolvedValueOnce("differs")   // aide-template.md
			.mockResolvedValueOnce("matches");  // versions.json

		const result = await upgrade(tempDir);
		const filtered = filterCategory(result, "methodology-docs");

		const differing = filtered.categories[0].files.filter((f) => f.status === "differs");
		expect(differing.length).toBeGreaterThan(0);
		for (const file of differing) {
			expect(file.canonicalContent).toBeDefined();
		}
	});
});

// ── Apply mode handler simulation ─────────────────────────────────────────────
// Tests that simulate the server handler's apply-mode branch: filter to a
// category, call applyFiles, recompute summary, strip canonicalContent.

vi.mock("./applyFiles/index.js");
import applyFiles from "./applyFiles/index.js";

describe("upgrade — apply mode (handler simulation)", () => {
	/** Simulate the handler's apply-mode path for a single category. */
	async function simulateApplyMode(
		result: UpgradeResult,
		category: string,
	): Promise<UpgradeCategoryResult[]> {
		const filtered = result.categories.filter((c) => c.category === category);
		return Promise.all(
			filtered.map(async (cat) => {
				const appliedFiles = await applyFiles(cat.files);
				const summary = {
					total: appliedFiles.length,
					differs: appliedFiles.filter((f) => f.status === "differs").length,
					missing: appliedFiles.filter((f) => f.status === "missing").length,
					matches: appliedFiles.filter((f) => f.status === "matches").length,
					updated: appliedFiles.filter((f) => f.status === "updated").length,
					created: appliedFiles.filter((f) => f.status === "created").length,
					unchanged: appliedFiles.filter((f) => f.status === "unchanged").length,
				};
				const manifestFiles = appliedFiles.map(({ canonicalContent: _content, ...rest }) => rest);
				return { ...cat, files: manifestFiles, summary };
			}),
		);
	}

	it("apply mode: returns updated/created statuses after applying differs/missing files", async () => {
		wireDefaultMocks();
		vi.mocked(compareFile)
			.mockResolvedValueOnce("differs")   // aide-spec.md
			.mockResolvedValueOnce("missing")   // aide-template.md
			.mockResolvedValueOnce("matches");  // versions.json

		// applyFiles maps differs→updated, missing→created
		vi.mocked(applyFiles).mockImplementation(async (files) =>
			files.map((f) => {
				if (f.status === "differs") return { ...f, status: "updated" as const, canonicalContent: undefined };
				if (f.status === "missing") return { ...f, status: "created" as const, canonicalContent: undefined };
				return f;
			}),
		);

		const result = await upgrade(tempDir);
		const applied = await simulateApplyMode(result, "methodology-docs");

		expect(applied).toHaveLength(1);
		const cat = applied[0];
		expect(cat.summary.updated).toBe(1);
		expect(cat.summary.created).toBe(1);
		expect(cat.summary.differs).toBe(0);
		expect(cat.summary.missing).toBe(0);
	});

	it("apply mode: no canonicalContent in manifest files", async () => {
		wireDefaultMocks();
		vi.mocked(compareFile)
			.mockResolvedValueOnce("differs")
			.mockResolvedValueOnce("differs")
			.mockResolvedValueOnce("matches");

		vi.mocked(applyFiles).mockImplementation(async (files) =>
			files.map((f) => ({
				...f,
				status: f.status === "differs" ? ("updated" as const) : f.status,
				canonicalContent: undefined,
			})),
		);

		const result = await upgrade(tempDir);
		const applied = await simulateApplyMode(result, "methodology-docs");

		for (const file of applied[0].files) {
			expect(file).not.toHaveProperty("canonicalContent");
		}
	});

	it("apply mode: summary total matches file count", async () => {
		wireDefaultMocks();
		vi.mocked(compareFile).mockResolvedValue("differs");

		vi.mocked(applyFiles).mockImplementation(async (files) =>
			files.map((f) => ({ ...f, status: "updated" as const, canonicalContent: undefined })),
		);

		const result = await upgrade(tempDir);
		const applied = await simulateApplyMode(result, "methodology-docs");

		const cat = applied[0];
		expect(cat.summary.total).toBe(cat.files.length);
		expect(cat.summary.updated).toBe(cat.files.length);
	});

	it.each([
		{ launcherStatus: "differs" as const, applied: "updated" },
		{ launcherStatus: "missing" as const, applied: "created" },
	])("apply mode: a $launcherStatus launcher comes back $applied without canonicalContent", async ({ launcherStatus, applied }) => {
		wireDefaultMocks();
		const launcherPath = join(tempDir, ".aide", "bin", "aide-tree.mjs");
		vi.mocked(checkAideTree).mockResolvedValue({
			name: ".aide/bin/aide-tree.mjs",
			filePath: launcherPath,
			status: launcherStatus,
			category: "methodology-docs",
			canonicalContent: "canonical launcher",
		});
		vi.mocked(applyFiles).mockImplementation(async (files) =>
			files.map((f) => {
				if (f.status === "differs") return { ...f, status: "updated" as const, canonicalContent: undefined };
				if (f.status === "missing") return { ...f, status: "created" as const, canonicalContent: undefined };
				return f;
			}),
		);

		const result = await upgrade(tempDir);
		const manifest = (await simulateApplyMode(result, "methodology-docs"))[0];

		const launcher = manifest.files.find((f) => f.filePath === launcherPath);
		expect(launcher?.status).toBe(applied);
		expect(launcher).not.toHaveProperty("canonicalContent");
	});

	it("apply mode: only returns the requested category", async () => {
		wireDefaultMocks();
		vi.mocked(applyFiles).mockImplementation(async (files) => files);

		const result = await upgrade(tempDir);
		const applied = await simulateApplyMode(result, "agents");

		expect(applied).toHaveLength(1);
		expect(applied[0].category).toBe("agents");
	});
});

describe("UpgradeInput — brainChange and beforeHash", () => {
	const hash = "a".repeat(64);

	it.each([...brainContract.map(({ marker }) => marker), "launcher"])(
		"accepts brainChange %s with category brain",
		(brainChange) => {
			expect(UpgradeInput.safeParse({ category: "brain", brainChange }).success).toBe(true);
		},
	);

	it("accepts brainChange with a 64-char lowercase hex beforeHash", () => {
		expect(
			UpgradeInput.safeParse({ category: "brain", brainChange: "launcher", beforeHash: hash }).success,
		).toBe(true);
	});

	it("accepts a call with neither brainChange nor beforeHash", () => {
		expect(UpgradeInput.safeParse({ category: "brain" }).success).toBe(true);
		expect(UpgradeInput.safeParse({}).success).toBe(true);
	});

	it("rejects an unknown brainChange", () => {
		expect(UpgradeInput.safeParse({ category: "brain", brainChange: "not-a-section" }).success).toBe(false);
	});

	it("rejects brainChange with another category or no category", () => {
		expect(UpgradeInput.safeParse({ category: "agents", brainChange: "launcher" }).success).toBe(false);
		expect(UpgradeInput.safeParse({ brainChange: "launcher" }).success).toBe(false);
	});

	it("rejects beforeHash without brainChange", () => {
		expect(UpgradeInput.safeParse({ category: "brain", beforeHash: hash }).success).toBe(false);
	});

	it("rejects an uppercase or 63-char beforeHash", () => {
		expect(
			UpgradeInput.safeParse({ category: "brain", brainChange: "launcher", beforeHash: "A".repeat(64) }).success,
		).toBe(false);
		expect(
			UpgradeInput.safeParse({ category: "brain", brainChange: "launcher", beforeHash: "a".repeat(63) }).success,
		).toBe(false);
	});
});

describe("UpgradeInput — seedText", () => {
	const seedMarkers = brainContract.filter((entry) => entry.role === "seed").map(({ marker }) => marker);
	const liveMarkers = brainContract.filter((entry) => entry.role === "live").map(({ marker }) => marker);

	it.each(seedMarkers)("accepts seedText with category brain and seed section %s", (brainChange) => {
		expect(UpgradeInput.safeParse({ category: "brain", brainChange, seedText: "# A note" }).success).toBe(true);
	});

	it("rejects seedText without brainChange", () => {
		const result = UpgradeInput.safeParse({ category: "brain", seedText: "# A note" });
		expect(result.success).toBe(false);
		expect(result.error?.issues.map(({ message }) => message)).toContain("seedText requires brainChange");
	});

	it("rejects seedText with beforeHash", () => {
		const result = UpgradeInput.safeParse({
			category: "brain",
			brainChange: "kanban-index",
			seedText: "# A note",
			beforeHash: "a".repeat(64),
		});
		expect(result.success).toBe(false);
		expect(result.error?.issues.map(({ message }) => message)).toContain(
			"seedText is a read-only preview and takes no beforeHash",
		);
	});

	it.each([...liveMarkers, "launcher"])("rejects seedText for %s, which is not a seed section", (brainChange) => {
		const result = UpgradeInput.safeParse({ category: "brain", brainChange, seedText: "# A note" });
		expect(result.success).toBe(false);
		expect(result.error?.issues.map(({ message }) => message)).toContain("seedText is only valid for a seed section");
	});

	it("rejects seedText with another category", () => {
		expect(
			UpgradeInput.safeParse({ category: "agents", brainChange: "kanban-index", seedText: "# A note" }).success,
		).toBe(false);
	});

	it("rejects empty seedText", () => {
		expect(UpgradeInput.safeParse({ category: "brain", brainChange: "kanban-index", seedText: "" }).success).toBe(false);
	});
});

describe("UpgradeInput — targetVersion", () => {
	it.each([{ targetVersion: "0.13.1" }, { category: "mcp", targetVersion: "0.13.1" }])(
		"accepts %j",
		(input) => {
			expect(UpgradeInput.safeParse(input).success).toBe(true);
		},
	);

	it.each([
		{ category: "agents", targetVersion: "0.13.1" },
		{ category: "brain", targetVersion: "0.13.1" },
	])("rejects targetVersion with another category: %j", (input) => {
		expect(UpgradeInput.safeParse(input).success).toBe(false);
	});

	it.each(["latest", "^0.13.1", "0.13", "v0.13.1", "0.13.1-beta.1", "01.2.3", ""])(
		"rejects targetVersion %j",
		(targetVersion) => {
			expect(UpgradeInput.safeParse({ category: "mcp", targetVersion }).success).toBe(false);
		},
	);
});

describe("upgrade — targetVersion forwarding", () => {
	it("passes targetVersion to checkMcpConfig", async () => {
		wireDefaultMocks();

		await upgrade(tempDir, undefined, undefined, "0.13.1");

		expect(vi.mocked(checkMcpConfig)).toHaveBeenCalledWith(join(tempDir, ".mcp.json"), "0.13.1");
	});

	it("passes undefined to checkMcpConfig when no target is named", async () => {
		wireDefaultMocks();

		await upgrade(tempDir);

		expect(vi.mocked(checkMcpConfig)).toHaveBeenCalledWith(join(tempDir, ".mcp.json"), undefined);
	});
});

describe("upgrade — reference category", () => {
	it("reference sits right after version-metadata and is called with the project root and doc hub", async () => {
		wireDefaultMocks();

		const result = await upgrade(tempDir);

		const order = result.categories.map((c) => c.category);
		expect(order[order.indexOf("version-metadata") + 1]).toBe("reference");
		expect(vi.mocked(checkReference)).toHaveBeenCalledWith({ projectRoot: tempDir, docHubDir: ".aide/docs" });
	});

	it("reference drift is its own category, apart from methodology-docs", async () => {
		wireDefaultMocks();
		const referenceRoot = join(tempDir, ".aide", "reference");
		vi.mocked(checkReference).mockResolvedValue([
			{
				name: ".aide/reference/tools/index.md",
				filePath: join(referenceRoot, "tools", "index.md"),
				status: "differs",
				category: "reference",
				canonicalContent: "canonical content",
			},
			{
				name: ".aide/reference/hooks/SessionEnd.md",
				filePath: join(referenceRoot, "hooks", "SessionEnd.md"),
				status: "missing",
				category: "reference",
				canonicalContent: "canonical content",
			},
		]);

		const result = await upgrade(tempDir);

		const referenceCat = findCategory(result, "reference")!;
		expect(referenceCat.summary).toMatchObject({ total: 2, differs: 1, missing: 1 });
		expect(referenceCat.files.map((f) => f.name)).toEqual([
			".aide/reference/tools/index.md",
			".aide/reference/hooks/SessionEnd.md",
		]);
		const docsCat = findCategory(result, "methodology-docs")!;
		expect(docsCat.files.some((f) => f.filePath.startsWith(referenceRoot))).toBe(false);
	});
});

describe("upgrade — aide-tree launcher", () => {
	const launcherPath = () => join(tempDir, ".aide", "bin", "aide-tree.mjs");

	it("is checked once with the project root and doc hub, and is the last methodology-docs file", async () => {
		wireDefaultMocks();

		const result = await upgrade(tempDir);

		expect(vi.mocked(checkAideTree)).toHaveBeenCalledTimes(1);
		expect(vi.mocked(checkAideTree)).toHaveBeenCalledWith({ projectRoot: tempDir, docHubDir: ".aide/docs" });
		const files = findCategory(result, "methodology-docs")!.files;
		expect(files[files.length - 1].name).toBe(".aide/bin/aide-tree.mjs");
	});

	it("a differs launcher counts toward methodology-docs only and keeps its canonicalContent", async () => {
		wireDefaultMocks();
		vi.mocked(checkAideTree).mockResolvedValue({
			name: ".aide/bin/aide-tree.mjs",
			filePath: launcherPath(),
			status: "differs",
			category: "methodology-docs",
			canonicalContent: "canonical launcher",
		});

		const result = await upgrade(tempDir);

		const docsCat = findCategory(result, "methodology-docs")!;
		expect(docsCat.summary.differs).toBe(1);
		const launcher = docsCat.files.find((f) => f.filePath === launcherPath());
		expect(launcher?.status).toBe("differs");
		expect(launcher?.canonicalContent).toBe("canonical launcher");
		for (const cat of result.categories.filter((c) => c.category !== "methodology-docs")) {
			expect(cat.files.some((f) => f.filePath === launcherPath())).toBe(false);
		}
	});

	it("a missing launcher counts toward methodology-docs missing", async () => {
		wireDefaultMocks();
		vi.mocked(checkAideTree).mockResolvedValue({
			name: ".aide/bin/aide-tree.mjs",
			filePath: launcherPath(),
			status: "missing",
			category: "methodology-docs",
			canonicalContent: "canonical launcher",
		});

		const result = await upgrade(tempDir);

		expect(findCategory(result, "methodology-docs")!.summary.missing).toBe(1);
	});
});

describe("upgrade — retired category", () => {
	it("is called with the project root and framework config and sits right after skills", async () => {
		wireDefaultMocks();

		const result = await upgrade(tempDir);

		expect(vi.mocked(checkRetiredFiles)).toHaveBeenCalledWith({ projectRoot: tempDir, config: CLAUDE_CONFIG });
		const order = result.categories.map((c) => c.category);
		expect(order[order.indexOf("skills") + 1]).toBe("retired");
		expect(order).not.toContain("commands");
	});

	it("carries retired and edited results without canonicalContent", async () => {
		wireDefaultMocks();
		vi.mocked(checkRetiredFiles).mockResolvedValue([
			{
				name: ".claude/commands/aide/align.md",
				filePath: join(tempDir, ".claude", "commands", "aide", "align.md"),
				status: "retired",
				category: "retired",
			},
			{
				name: ".claude/commands/aide/spec.md",
				filePath: join(tempDir, ".claude", "commands", "aide", "spec.md"),
				status: "edited",
				category: "retired",
			},
		]);

		const result = await upgrade(tempDir);

		const retiredCat = findCategory(result, "retired")!;
		expect(retiredCat.summary.total).toBe(2);
		expect(retiredCat.files.map((f) => f.status)).toEqual(["retired", "edited"]);
		for (const file of retiredCat.files) {
			expect(file).not.toHaveProperty("canonicalContent");
		}
	});

	it("accepts retired and rejects commands as an input category", () => {
		expect(UpgradeInput.safeParse({ category: "retired" }).success).toBe(true);
		expect(UpgradeInput.safeParse({ category: "commands" }).success).toBe(false);
	});
});

describe("upgrade — hooks category", () => {
	it("assembles the hooks category after brain from checkHooksConfig", async () => {
		wireDefaultMocks();
		vi.mocked(checkHooksConfig).mockResolvedValue([
			{
				name: "Claude Code hooks",
				filePath: join(tempDir, ".claude", "settings.local.json"),
				status: "differs",
				category: "hooks",
				canonicalContent: "merged",
			},
		]);

		const result = await upgrade(tempDir);

		expect(result.categories.map((c) => c.category).slice(-2)).toEqual(["brain", "hooks"]);
		expect(findCategory(result, "hooks")!.summary.differs).toBe(1);
		expect(vi.mocked(checkHooksConfig)).toHaveBeenCalledWith({ projectRoot: tempDir, framework: "claude" });
	});

	it("reports an empty hooks category for a framework without hooks", async () => {
		wireDefaultMocks(CURSOR_CONFIG);
		vi.mocked(checkHooksConfig).mockResolvedValue([]);

		const result = await upgrade(tempDir);

		expect(findCategory(result, "hooks")!.summary.total).toBe(0);
		expect(vi.mocked(checkHooksConfig)).toHaveBeenCalledWith({ projectRoot: tempDir, framework: "cursor" });
	});

	it("accepts hooks as an input category", () => {
		expect(UpgradeInput.safeParse({ category: "hooks" }).success).toBe(true);
	});
});
