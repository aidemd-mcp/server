import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { mkdtemp, mkdir, writeFile, rm } from "node:fs/promises";
import { join } from "node:path";
import { tmpdir } from "node:os";
import discover from "./index.js";

let tempDir: string;

beforeEach(async () => {
	tempDir = await mkdtemp(join(tmpdir(), "aide-discover-"));
});

afterEach(async () => {
	await rm(tempDir, { recursive: true, force: true });
});

describe("discover", () => {
	it("returns 'no files found' when project has no .aide files", async () => {
		await writeFile(join(tempDir, "index.ts"), "// nothing");

		const result = await discover(tempDir);

		expect(result).toContain("No .aide files found");
	});

	it("returns tree with header showing spec count", async () => {
		await writeFile(join(tempDir, "index.ts"), "export default function() {}");
		await writeFile(join(tempDir, ".aide"), "Root spec for the module");
		await mkdir(join(tempDir, "sub"), { recursive: true });
		await writeFile(join(tempDir, "sub", "research.aide"), "Research data");

		const result = await discover(tempDir);

		expect(result).toContain("2 specs found");
		expect(result).toContain("[intent]");
		expect(result).toContain("[research]");
	});

	it("shallow scan (no path) omits summaries and warnings", async () => {
		await writeFile(join(tempDir, ".aide"), "# Title\n\nSummary content here");
		await writeFile(join(tempDir, "intent.aide"), "Also intent");
		await writeFile(join(tempDir, "index.ts"), "export default function() {}");

		const result = await discover(tempDir);

		expect(result).toContain("[intent]");
		expect(result).not.toContain("Summary content here");
		expect(result).not.toContain("⚠ Warnings:");
	});

	it("deep scan (with path) includes checkbox summaries and warnings", async () => {
		await writeFile(join(tempDir, ".aide"), "---\ndescription: Root intent\n---\n");
		await writeFile(join(tempDir, "intent.aide"), "---\ndescription: Also intent\n---\n");
		await writeFile(join(tempDir, "todo.aide"), "- [x] Done\n- [ ] Not done");
		await writeFile(join(tempDir, "index.ts"), "export default function() {}");

		const result = await discover(tempDir, ".");

		expect(result).toContain("1/2 done");
		expect(result).toContain("⚠ Warnings:");
		expect(result).toContain("Both .aide and intent.aide");
	});

	it("scopes scan to subdirectory when path is provided", async () => {
		await mkdir(join(tempDir, "a"), { recursive: true });
		await mkdir(join(tempDir, "b"), { recursive: true });
		await writeFile(join(tempDir, "a", ".aide"), "A spec");
		await writeFile(join(tempDir, "b", ".aide"), "B spec");

		const result = await discover(tempDir, "a");

		expect(result).toContain("1 spec found");
	});

	it("deep scan includes ancestor chain before subtree when ancestors exist", async () => {
		// Root-level ancestor spec
		await mkdir(join(tempDir, ".aide"), { recursive: true });
		await writeFile(
			join(tempDir, ".aide", "intent.aide"),
			"---\ndescription: Root project intent\n---\n",
		);

		// Target subtree with its own spec
		await mkdir(join(tempDir, "src"), { recursive: true });
		await writeFile(join(tempDir, "src", ".aide"), "---\ndescription: Src spec\n---\n");

		const result = await discover(tempDir, "src");

		expect(result).toContain("Ancestor chain:");
		expect(result).toContain("Root project intent");

		// Ancestor chain must appear before the tree
		const ancestorIndex = result.indexOf("Ancestor chain:");
		const treeIndex = result.indexOf("src/");
		expect(ancestorIndex).toBeGreaterThanOrEqual(0);
		expect(treeIndex).toBeGreaterThanOrEqual(0);
		expect(ancestorIndex).toBeLessThan(treeIndex);
	});

	it("deep scan shows [aligned] on the ancestor line of a spec that records alignment: aligned", async () => {
		await mkdir(join(tempDir, "src", "tools"), { recursive: true });
		await writeFile(
			join(tempDir, "src", ".aide"),
			"---\ndescription: Src spec\nalignment: aligned\n---\n",
		);
		await writeFile(join(tempDir, "src", "tools", ".aide"), "---\ndescription: Tools spec\n---\n");

		const result = await discover(tempDir, "src/tools");

		expect(result).toContain("Ancestor chain:");
		expect(result).toContain("src/.aide — Src spec [aligned]");
	});

	it("deep scan with no ancestors above target omits ancestor chain section", async () => {
		// No specs above the target — only a spec inside the target
		await mkdir(join(tempDir, "sub"), { recursive: true });
		await writeFile(join(tempDir, "sub", ".aide"), "---\ndescription: Sub spec\n---\n");

		const result = await discover(tempDir, "sub");

		expect(result).not.toContain("Ancestor chain:");
	});

	it("shallow scan (no path) does not include ancestor chain", async () => {
		await mkdir(join(tempDir, ".aide"), { recursive: true });
		await writeFile(
			join(tempDir, ".aide", "intent.aide"),
			"---\ndescription: Root intent\n---\n",
		);

		const result = await discover(tempDir);

		expect(result).not.toContain("Ancestor chain:");
	});
});

describe("discover — proposed specs", () => {
	const APPROVED_WITHOUT_CODE =
		"Approved with no code yet: this folder and its subfolders hold no code (only AIDE files, Markdown and dot-files).";

	/** Writes a spec with the given frontmatter lines at the folder, creating it. */
	async function writeSpec(folder: string, frontmatter: string): Promise<void> {
		await mkdir(join(tempDir, folder), { recursive: true });
		await writeFile(join(tempDir, folder, ".aide"), `---\n${frontmatter}\n---\n`);
	}

	/** A frontmatter field long enough that the block runs past the 500-character shallow head, which still shows the approval line ahead of it. */
	const LONG_INTENT = `intent: >\n  ${"A long statement of intent. ".repeat(30)}`;

	it("tags a proposed spec in the project map", async () => {
		await writeSpec("feature", "description: Draft spec\napproval: proposed");

		const result = await discover(tempDir);

		expect(result).toContain(".aide [intent: proposed] — Draft spec");
	});

	it("tags a proposed spec in a scoped subtree", async () => {
		await writeSpec("feature", "description: Draft spec\napproval: proposed");

		const result = await discover(tempDir, "feature");

		expect(result).toContain(".aide [intent: proposed] — Draft spec");
	});

	it.each([[undefined], ["feature"]])(
		"tags a proposed spec whose frontmatter runs past 500 characters (path %s)",
		async (path) => {
			await writeSpec("feature", `description: Draft spec\napproval: proposed\n${LONG_INTENT}`);

			const result = await discover(tempDir, path);

			expect(result).toContain(".aide [intent: proposed] — Draft spec");
		},
	);

	it("leaves an approved spec tagged [intent]", async () => {
		await writeSpec("feature", "description: Settled spec\napproval: approved");

		const result = await discover(tempDir, "feature");

		expect(result).toContain(".aide [intent] — Settled spec");
		expect(result).not.toContain("[intent: proposed]");
	});

	it("shows the proposed parent in the ancestor chain of a child, with no approval badge on an approved one", async () => {
		await writeSpec("parent", "description: Draft parent\napproval: proposed");
		await writeSpec("settled", "description: Settled parent\napproval: approved");
		await writeSpec("parent/child", "description: Child spec");
		await writeSpec("settled/child", "description: Settled child");

		const proposedChain = await discover(tempDir, "parent/child");
		const approvedChain = await discover(tempDir, "settled/child");

		expect(proposedChain).toContain("parent/.aide — Draft parent [proposed]");
		expect(approvedChain).toContain("settled/.aide — Settled parent");
		expect(approvedChain).not.toContain("[proposed]");
		expect(approvedChain).not.toContain("[approved]");
	});

	it("draws no code-less warning for a proposed spec", async () => {
		await writeSpec("feature", "description: Draft spec\napproval: proposed");

		const result = await discover(tempDir, "feature");

		expect(result).not.toContain(APPROVED_WITHOUT_CODE);
		expect(result).not.toContain("⚠ Warnings:");
	});

	it("draws the approved-with-no-code-yet message for an approved code-less spec", async () => {
		await writeSpec("feature", "description: Settled spec\napproval: approved");

		const result = await discover(tempDir, "feature");

		expect(result).toContain(APPROVED_WITHOUT_CODE);
	});
});
