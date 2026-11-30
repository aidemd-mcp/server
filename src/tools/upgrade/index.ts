import { z } from "zod";
import { join, dirname } from "node:path";
import brainContract from "@/service/brainContract/index.js";
import type {
	BrainChangeTarget,
	FrameworkType,
	UpgradeCategory,
	UpgradeCategoryResult,
	UpgradeFileResult,
	UpgradeResult,
} from "@/types/index.js";
import detectFramework from "@/service/install/detectFramework/index.js";
import { readCanonicalDoc, listMethodologyDocs, listAgents, listSkills } from "@/service/install/initContent/index.js";
import { COMMANDS } from "@/service/install/scaffoldCommands/index.js";
import scaffoldReadme from "@/service/install/scaffoldReadme/index.js";
import resolveProjectRoot from "./resolveProjectRoot/index.js";
import compareFile from "./compareFile/index.js";
import spliceStub from "./spliceStub/index.js";
import readVersionsManifest from "./buildVersionsMeta/index.js";
import checkBrainConfig from "./checkBrainConfig/index.js";
import checkMcpConfig from "./checkMcpConfig/index.js";
import checkHooksConfig from "./checkHooksConfig/index.js";
import checkReference from "./checkReference/index.js";
import { checkZedConfig } from "./checkIdeConfig/index.js";

const brainChangeTargets: BrainChangeTarget[] = [...brainContract.map(({ marker }) => marker), "launcher"];
const SEED_TARGETS = new Set<BrainChangeTarget>(
	brainContract.filter((entry) => entry.role === "seed").map(({ marker }) => marker),
);
const BRAIN_CHANGE_TARGETS = brainChangeTargets as [BrainChangeTarget, ...BrainChangeTarget[]];

export const UpgradeInput = z.object({
	framework: z
		.enum(["claude", "cursor", "windsurf", "copilot"])
		.optional()
		.describe("Force a specific framework instead of auto-detecting"),
	path: z
		.string()
		.optional()
		.describe("Custom project root path (defaults to server working directory)"),
	category: z
		.enum(["pointer-stub", "methodology-docs", "version-metadata", "reference", "commands", "agents", "skills", "mcp", "ide", "readme", "brain", "hooks"])
		.optional()
		.describe("When provided, applies that category. For package-owned categories the call writes all differs/missing files to disk and returns a manifest (no canonicalContent). For `brain` it inserts missing sections (no `brainChange`), previews one change (`brainChange` alone), or applies it (`brainChange` + `beforeHash`); it never rewrites an existing section outside an applied change. When omitted, return all categories as metadata-only summaries (no canonicalContent fields)."),
	brainChange: z
		.enum(BRAIN_CHANGE_TARGETS)
		.optional()
		.describe("Brain-category-only selector for one stale section (its marker) or the legacy launcher (`launcher`). Without `beforeHash` the call previews that one change read-only; with `beforeHash` it applies it."),
	beforeHash: z
		.string()
		.regex(/^[0-9a-f]{64}$/)
		.optional()
		.describe("The `beforeHash` a `brainChange` preview returned. Turns the call into the guarded apply: the change is written only if the current bytes still hash to this value."),
	seedText: z
		.string()
		.min(1)
		.optional()
		.describe("Brain-category-only: the text of one seeded brain note exactly as read, with `brainChange` naming its seed section. The call previews that note read-only: seed-change (with before and after), seed-current or seed-customized. Never with `beforeHash`."),
	targetVersion: z
		.string()
		.regex(/^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/)
		.optional()
		.describe("Exact published x.y.z version to judge the project's local aide entry's npx pin against. With category \"mcp\" the tool moves the pin to it; with no category the move is shown read-only. Ignored for a global entry, which is never moved."),
}).superRefine((input, ctx) => {
	if (input.targetVersion !== undefined && input.category !== undefined && input.category !== "mcp") {
		ctx.addIssue({
			code: "custom",
			path: ["targetVersion"],
			message: "targetVersion is only valid with category \"mcp\" or with no category",
		});
	}
	if (input.brainChange !== undefined && input.category !== "brain") {
		ctx.addIssue({
			code: "custom",
			path: ["brainChange"],
			message: "brainChange is only valid with category \"brain\"",
		});
	}
	if (input.seedText !== undefined && input.brainChange === undefined) {
		ctx.addIssue({
			code: "custom",
			path: ["seedText"],
			message: "seedText requires brainChange",
		});
	}
	if (input.seedText !== undefined && input.beforeHash !== undefined) {
		ctx.addIssue({
			code: "custom",
			path: ["seedText"],
			message: "seedText is a read-only preview and takes no beforeHash",
		});
	}
	if (input.seedText !== undefined && input.brainChange !== undefined && !SEED_TARGETS.has(input.brainChange)) {
		ctx.addIssue({
			code: "custom",
			path: ["seedText"],
			message: "seedText is only valid for a seed section",
		});
	}
	if (input.beforeHash !== undefined && input.brainChange === undefined) {
		ctx.addIssue({
			code: "custom",
			path: ["beforeHash"],
			message: "beforeHash requires brainChange",
		});
	}
});

/** Build an `UpgradeCategoryResult` from a flat list of file results. */
function buildCategoryResult(
	category: UpgradeCategory,
	files: UpgradeFileResult[],
): UpgradeCategoryResult {
	const summary = {
		total: files.length,
		differs: files.filter((f) => f.status === "differs").length,
		missing: files.filter((f) => f.status === "missing").length,
		matches: files.filter((f) => f.status === "matches").length,
	};
	return { category, files, summary };
}

/**
 * Compare every driftable AIDE methodology artifact against canonical and
 * return structured per-category results.
 *
 * The tool is read-only — it never writes files. The calling agent presents
 * per-category results to the user and applies only the categories the user
 * confirms.
 *
 * `targetVersion`, when given, is the version a local aide entry's pin is
 * judged against (normally `aide_info`'s `behind.latest`); detection stays
 * read-only.
 */
export default async function upgrade(
	root: string,
	framework?: FrameworkType,
	path?: string,
	targetVersion?: string,
): Promise<UpgradeResult> {
	const projectRoot = resolveProjectRoot(root, path);
	const config = await detectFramework(projectRoot, framework);

	const docHubAbsolute = join(projectRoot, config.docHubDir);
	const commandDirAbsolute = join(projectRoot, config.commandDir);
	const agentDirAbsolute = join(projectRoot, config.agentDir);
	const skillDirAbsolute = join(projectRoot, config.skillDir);

	// ── a. Pointer stub ──────────────────────────────────────────────────────
	const stubResult = await spliceStub(
		join(projectRoot, config.configPath),
		config.docHubDir,
	);

	// ── b. Methodology docs ──────────────────────────────────────────────────
	const docResults: UpgradeFileResult[] = [];
	for (const entry of listMethodologyDocs()) {
		const hostPath = join(docHubAbsolute, entry.hostFilename);
		const canonical = readCanonicalDoc(entry.canonical);
		const status = await compareFile(hostPath, canonical);
		docResults.push({
			name: `${config.docHubDir}/${entry.hostFilename}`,
			filePath: hostPath,
			status,
			category: "methodology-docs",
			...(status !== "matches" ? { canonicalContent: canonical } : {}),
		});
	}

	// ── c. Version metadata ──────────────────────────────────────────────────
	const versionsMap = readVersionsManifest();
	const versionsJson = JSON.stringify(versionsMap, null, 2) + "\n";
	const aideRoot = join(docHubAbsolute, "..");
	const versionsHostPath = join(aideRoot, "versions.json");
	const versionsStatus = await compareFile(versionsHostPath, versionsJson);
	const versionResults: UpgradeFileResult[] = [
		{
			name: `${dirname(config.docHubDir)}/versions.json`,
			filePath: versionsHostPath,
			status: versionsStatus,
			category: "version-metadata",
			...(versionsStatus !== "matches" ? { canonicalContent: versionsJson } : {}),
		},
	];

	// ── c2. Tool and hook reference ──────────────────────────────────────────
	const referenceResults = await checkReference({ projectRoot, docHubDir: config.docHubDir });

	// ── d. Commands ──────────────────────────────────────────────────────────
	const commandResults: UpgradeFileResult[] = [];
	for (const cmd of COMMANDS) {
		const hostPath = join(commandDirAbsolute, cmd.hostPath);
		const canonical = readCanonicalDoc(cmd.canonical);
		const status = await compareFile(hostPath, canonical);
		commandResults.push({
			name: cmd.displayName,
			filePath: hostPath,
			status,
			category: "commands",
			...(status !== "matches" ? { canonicalContent: canonical } : {}),
		});
	}

	// ── e. Agents ────────────────────────────────────────────────────────────
	const agentResults: UpgradeFileResult[] = [];
	for (const entry of listAgents()) {
		const hostPath = join(agentDirAbsolute, entry.hostFilename);
		const canonical = readCanonicalDoc(entry.canonical);
		const status = await compareFile(hostPath, canonical);
		agentResults.push({
			name: `agents/${entry.hostFilename}`,
			filePath: hostPath,
			status,
			category: "agents",
			...(status !== "matches" ? { canonicalContent: canonical } : {}),
		});
	}

	// ── f. Skills ────────────────────────────────────────────────────────────
	const skillResults: UpgradeFileResult[] = [];
	for (const entry of listSkills()) {
		const hostPath = join(skillDirAbsolute, entry.hostPath);
		const canonical = readCanonicalDoc(entry.canonical);
		const status = await compareFile(hostPath, canonical);
		skillResults.push({
			name: `skills/${entry.hostPath}`,
			filePath: hostPath,
			status,
			category: "skills",
			...(status !== "matches" ? { canonicalContent: canonical } : {}),
		});
	}

	// ── g. MCP config ────────────────────────────────────────────────────────
	const mcpResult = await checkMcpConfig(join(projectRoot, config.mcpConfigPath), targetVersion);

	// ── h. IDE config ────────────────────────────────────────────────────────
	const zedResult = await checkZedConfig(projectRoot);
	// ── i. README ────────────────────────────────────────────────────────────
	const readmeInitStep = await scaffoldReadme(projectRoot);
	// Map InitStep statuses to UpgradeFileResult:
	// - would-create → README absent or badge absent: "missing" with content.
	// - exists → README and badge both present: "matches".
	const readmeFileResult: UpgradeFileResult = readmeInitStep.status === "would-create"
		? {
				name: "README",
				filePath: readmeInitStep.filePath,
				status: "missing",
				category: "readme",
				canonicalContent: readmeInitStep.content,
			}
		: {
				name: "README",
				filePath: readmeInitStep.filePath,
				status: "matches",
				category: "readme",
			};

	// ── j. Brain config ─────────────────────────────────────────────────────
	const brainResult = await checkBrainConfig(projectRoot);

	// ── k. Claude Code hooks ────────────────────────────────────────────────
	const hooksResults = await checkHooksConfig({ projectRoot, framework: config.framework });

	// ── Assemble categories ──────────────────────────────────────────────────
	const categories: UpgradeCategoryResult[] = [
		buildCategoryResult("pointer-stub", [stubResult]),
		buildCategoryResult("methodology-docs", docResults),
		buildCategoryResult("version-metadata", versionResults),
		buildCategoryResult("reference", referenceResults),
		buildCategoryResult("commands", commandResults),
		buildCategoryResult("agents", agentResults),
		buildCategoryResult("skills", skillResults),
		buildCategoryResult("mcp", [mcpResult]),
		buildCategoryResult("ide", [zedResult]),
		buildCategoryResult("readme", [readmeFileResult]),
		buildCategoryResult("brain", [brainResult]),
		buildCategoryResult("hooks", hooksResults),
	];

	return { framework: config.framework, categories };
}
