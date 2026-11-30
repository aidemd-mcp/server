import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { mkdtemp, mkdir, writeFile, rm } from "node:fs/promises";
import * as fsPromises from "node:fs/promises";
import { join } from "node:path";
import { tmpdir } from "node:os";
import scan from "./index.js";

vi.mock("node:fs/promises", async (importOriginal) => {
	const actual = await importOriginal<typeof import("node:fs/promises")>();
	return { ...actual, readFile: vi.fn(actual.readFile) };
});

let tempDir: string;

beforeEach(async () => {
	tempDir = await mkdtemp(join(tmpdir(), "aide-scan-"));
});

afterEach(async () => {
	await rm(tempDir, { recursive: true, force: true });
});

describe("scan", () => {
	it("finds .aide files recursively", async () => {
		await mkdir(join(tempDir, "sub"), { recursive: true });
		await writeFile(join(tempDir, ".aide"), "Root intent spec for the project");
		await writeFile(join(tempDir, "sub", "research.aide"), "Research data and sources");

		const result = await scan(tempDir);

		expect(result.root).toBe(tempDir);
		expect(result.files).toHaveLength(2);

		const paths = result.files.map((f) => f.relativePath);
		expect(paths).toContain(".aide");
		expect(paths).toContain("sub/research.aide");
	});

	it("classifies file types correctly", async () => {
		await writeFile(join(tempDir, ".aide"), "Intent content");
		await writeFile(join(tempDir, "research.aide"), "Research content");
		await writeFile(join(tempDir, "todo.aide"), "- [ ] Check something");

		const result = await scan(tempDir);
		const byType = Object.fromEntries(result.files.map((f) => [f.type, f.relativePath]));

		expect(byType.intent).toBe(".aide");
		expect(byType.research).toBe("research.aide");
		expect(byType.todo).toBe("todo.aide");
	});

	it("skips node_modules and .git directories", async () => {
		await mkdir(join(tempDir, "node_modules", "pkg"), { recursive: true });
		await mkdir(join(tempDir, ".git", "hooks"), { recursive: true });
		await writeFile(join(tempDir, "node_modules", "pkg", ".aide"), "Should be skipped");
		await writeFile(join(tempDir, ".git", "hooks", ".aide"), "Should be skipped");
		await writeFile(join(tempDir, ".aide"), "Should be found");

		const result = await scan(tempDir);

		expect(result.files).toHaveLength(1);
		expect(result.files[0].relativePath).toBe(".aide");
	});

	it("extracts checkbox summary for plan files", async () => {
		await writeFile(
			join(tempDir, "plan.aide"),
			"- [x] Step one\n- [x] Step two\n- [ ] Step three",
		);

		const result = await scan(tempDir);

		expect(result.files[0].summary).toBe("2/3 done");
	});

	it("extracts checkbox summary for todo files", async () => {
		await writeFile(
			join(tempDir, "todo.aide"),
			"- [x] Fix A\n- [ ] Fix B",
		);

		const result = await scan(tempDir);

		expect(result.files[0].summary).toBe("1/2 done");
	});

	it("leaves summary empty for intent files", async () => {
		await writeFile(
			join(tempDir, ".aide"),
			"---\ndescription: Test spec\n---\n# Title\n\nBody text here.",
		);

		const result = await scan(tempDir);

		expect(result.files[0].summary).toBe("");
		expect(result.files[0].description).toBe("Test spec");
	});

	it("scopes to subdirectory when path is provided", async () => {
		await mkdir(join(tempDir, "a"), { recursive: true });
		await mkdir(join(tempDir, "b"), { recursive: true });
		await writeFile(join(tempDir, "a", ".aide"), "A spec");
		await writeFile(join(tempDir, "b", ".aide"), "B spec");

		const result = await scan(tempDir, "a");

		expect(result.files).toHaveLength(1);
		expect(result.files[0].relativePath).toBe("a/.aide");
	});

	it("normalizes paths to POSIX forward slashes", async () => {
		await mkdir(join(tempDir, "deep", "nested"), { recursive: true });
		await writeFile(join(tempDir, "deep", "nested", ".aide"), "Nested spec");

		const result = await scan(tempDir);

		expect(result.files[0].relativePath).toBe("deep/nested/.aide");
		expect(result.files[0].relativePath).not.toContain("\\");
	});

	it("shallow mode skips content reading — summaries are empty", async () => {
		await writeFile(
			join(tempDir, ".aide"),
			"# Title\n\nThis is the first real content line of the spec.",
		);

		const result = await scan(tempDir, undefined, true);

		expect(result.files).toHaveLength(1);
		expect(result.files[0].summary).toBe("");
		expect(result.files[0].type).toBe("intent");
		expect(result.files[0].relativePath).toBe(".aide");
	});

	it("returns empty files array when no .aide files exist", async () => {
		await writeFile(join(tempDir, "readme.md"), "Not an aide file");

		const result = await scan(tempDir);

		expect(result.files).toHaveLength(0);
	});

	it("populates description from frontmatter in deep mode", async () => {
		await writeFile(
			join(tempDir, ".aide"),
			`---
scope: tools/discover
description: Map-making tool that returns spec locations and ancestor intent chains
intent: Find .aide files.
---

## Context

Body text here.
`,
		);

		const result = await scan(tempDir);

		expect(result.files[0].description).toBe(
			"Map-making tool that returns spec locations and ancestor intent chains",
		);
	});

	it("falls back to first sentence of intent when description is absent in deep mode", async () => {
		await writeFile(
			join(tempDir, ".aide"),
			`---
scope: tools/discover
intent: Walk the filesystem and collect specs. Return a tree.
---

## Context

Body text here.
`,
		);

		const result = await scan(tempDir);

		expect(result.files[0].description).toBe("Walk the filesystem and collect specs");
	});

	it("leaves description empty when frontmatter has neither description nor intent", async () => {
		await writeFile(
			join(tempDir, ".aide"),
			`---
scope: tools/discover
---

## Context

Body text here.
`,
		);

		const result = await scan(tempDir);

		expect(result.files[0].description).toBe("");
	});

	it("shallow mode reads only the head of a large file, never the whole file", async () => {
		const head = "---\nscope: big\ndescription: Head description\n---\n";
		// A tail that would change the result if it were read: a second description line.
		const tail = "\ndescription: Tail description\n";
		await writeFile(join(tempDir, ".aide"), head + "x".repeat(2_000_000) + tail);
		vi.mocked(fsPromises.readFile).mockClear();

		const result = await scan(tempDir, undefined, true);

		expect(result.files[0].description).toBe("Head description");
		expect(fsPromises.readFile).not.toHaveBeenCalled();
	});

	it("shallow mode cuts a multi-byte head at 500 characters like a full read would", async () => {
		const prefix = "---\nscope: m\ndescription: ";
		await writeFile(join(tempDir, ".aide"), prefix + "\u00e9".repeat(600) + "\n---\n");

		const result = await scan(tempDir, undefined, true);

		expect(result.files[0].description).toBe("\u00e9".repeat(500 - prefix.length));
	});

	it("populates description from frontmatter in shallow mode", async () => {
		await writeFile(
			join(tempDir, ".aide"),
			`---
scope: cli
description: Terminal TUI for browsing the .aide intent tree
intent: >
  Give developers a terminal-native way to explore.
---

## Context

Body text here.
`,
		);

		const result = await scan(tempDir, undefined, true);

		expect(result.files[0].summary).toBe("");
		expect(result.files[0].description).toBe("Terminal TUI for browsing the .aide intent tree");
	});

	it("falls back to first sentence of intent when description is absent in shallow mode", async () => {
		await writeFile(
			join(tempDir, ".aide"),
			`---
scope: cli
intent: Give developers a terminal view. More detail here.
---

## Context

Body text here.
`,
		);

		const result = await scan(tempDir, undefined, true);

		expect(result.files[0].summary).toBe("");
		expect(result.files[0].description).toBe("Give developers a terminal view");
	});

	it("leaves description empty in shallow mode when frontmatter has neither description nor intent", async () => {
		await writeFile(
			join(tempDir, ".aide"),
			`---
scope: cli
---

## Context

Body text here.
`,
		);

		const result = await scan(tempDir, undefined, true);

		expect(result.files[0].summary).toBe("");
		expect(result.files[0].description).toBe("");
	});

	it("extracts description via regex fallback when frontmatter closing --- is beyond 500 bytes", async () => {
		// Build a frontmatter block where the closing `---` does not appear within
		// the first 500 bytes. parseFrontmatter will return null for the sliced head,
		// forcing the extractShallowFields regex path to run.
		const padding = "x".repeat(450);
		const content = `---
description: Fallback description via regex
scope: ${padding}
---

## Body

This is the body text.
`;

		await writeFile(join(tempDir, ".aide"), content);

		const result = await scan(tempDir, undefined, true);

		expect(result.files[0].description).toBe("Fallback description via regex");
	});

	describe.each([
		["deep", false],
		["shallow", true],
	])("governed values in %s mode", (_label, shallow) => {
		async function scanOne(name: string, content: string, dir = "") {
			if (dir) await mkdir(join(tempDir, dir), { recursive: true });
			await writeFile(join(tempDir, dir, name), content);
			const result = await scan(tempDir, undefined, shallow);
			return result.files[0];
		}

		it("reads a legacy status: aligned on .aide as alignment: aligned", async () => {
			const file = await scanOne(".aide", "---\nscope: src\ndescription: MCP server root\nstatus: aligned\n---\n");
			expect(file.alignment).toBe("aligned");
			expect(file.workStatus).toBeUndefined();
		});

		it("reads a legacy status: misaligned on .aide as alignment: misaligned", async () => {
			const file = await scanOne(".aide", "---\nscope: src\ndescription: Service modules\nstatus: misaligned\n---\n");
			expect(file.alignment).toBe("misaligned");
		});

		it("reads alignment: unreviewed on .aide", async () => {
			const file = await scanOne(".aide", "---\nscope: src\nalignment: unreviewed\n---\n");
			expect(file.alignment).toBe("unreviewed");
		});

		it("leaves alignment undefined when the spec records none", async () => {
			const file = await scanOne(".aide", "---\nscope: src\ndescription: Some module\n---\n");
			expect(file.alignment).toBeUndefined();
		});

		it("finds alignment after a description that pushes the closing --- past 500 bytes", async () => {
			const longDescription = "x".repeat(300);
			const longIntent = "y".repeat(400);
			const file = await scanOne(".aide", `---\nscope: src\ndescription: ${longDescription}\nalignment: aligned\nintent: ${longIntent}\n---\n`);
			expect(file.alignment).toBe("aligned");
		});

		it("reads plan.aide status: approved as workStatus and never as alignment", async () => {
			const file = await scanOne("plan.aide", "---\nstatus: approved\n---\n- [ ] Step one\n");
			expect(file.workStatus).toBe("approved");
			expect(file.alignment).toBeUndefined();
		});

		it("reads todo.aide status: proposed as workStatus", async () => {
			const file = await scanOne("todo.aide", "---\nstatus: proposed\n---\n- [ ] Fix one\n");
			expect(file.workStatus).toBe("proposed");
			expect(file.alignment).toBeUndefined();
		});

		it("reads no workStatus from the retired status: in-flight", async () => {
			const file = await scanOne("todo.aide", "---\nstatus: in-flight\n---\n- [ ] Fix one\n");
			expect(file.workStatus).toBeUndefined();
			expect(file.alignment).toBeUndefined();
		});

		it("reads neither field from plan.aide status: aligned", async () => {
			const file = await scanOne("plan.aide", "---\nstatus: aligned\n---\n- [ ] Step one\n");
			expect(file.workStatus).toBeUndefined();
			expect(file.alignment).toBeUndefined();
		});

		it("reads neither field from brief.aide status: approved", async () => {
			const file = await scanOne("brief.aide", "---\nstatus: approved\n---\n## Commitments\n");
			expect(file.workStatus).toBeUndefined();
			expect(file.alignment).toBeUndefined();
		});

		it("reads neither field from .aide/session.aide", async () => {
			const file = await scanOne("session.aide", "---\nstatus: approved\nalignment: aligned\n---\n", ".aide");
			expect(file.workStatus).toBeUndefined();
			expect(file.alignment).toBeUndefined();
		});

		it.each([
			["proposed", "approval: proposed", "proposed"],
			["approved", "approval: approved", "approved"],
			["quoted", 'approval: "proposed"', "proposed"],
			["invalid", "approval: maybe", "unreadable"],
		])("reads approval %s on an intent spec", async (_name, line, expected) => {
			const file = await scanOne(".aide", `---\nscope: src\nalignment: aligned\n${line}\n---\n`);
			expect(file.approval).toBe(expected);
			expect(file.alignment).toBe("aligned");
		});

		it("reads a spec that records no approval as approved", async () => {
			const file = await scanOne(".aide", "---\nscope: src\nalignment: aligned\n---\n");
			expect(file.approval).toBe("approved");
		});

		it("reads a spec with no frontmatter as approved", async () => {
			const file = await scanOne(".aide", "Plain prose spec\n");
			expect(file.approval).toBe("approved");
		});

		it("never takes status: proposed on a spec for approval", async () => {
			const file = await scanOne(".aide", "---\nscope: src\nstatus: proposed\n---\n");
			expect(file.approval).toBe("approved");
		});

		it.each([
			["plan.aide", ""],
			["todo.aide", ""],
			["brief.aide", ""],
			["session.aide", ".aide"],
			["brain.aide", ".aide/config"],
		])("carries no approval on %s", async (name, dir) => {
			const file = await scanOne(name, "---\nstatus: proposed\napproval: proposed\n---\n- [ ] x\n", dir);
			expect(file.approval).toBeUndefined();
		});

		it("reads neither field from brain.aide with a status: line", async () => {
			const file = await scanOne("brain.aide", "---\nname: brain\nstatus: aligned\n---\n", ".aide/config");
			expect(file.workStatus).toBeUndefined();
			expect(file.alignment).toBeUndefined();
		});
	});


	it("reads approval proposed when the template-order block closes past 500 characters (shallow)", async () => {
		const longDescription = "x".repeat(600);
		await writeFile(join(tempDir, ".aide"), `---\nscope: src\nalignment: unreviewed\napproval: proposed\ndescription: ${longDescription}\n---\n`);
		const result = await scan(tempDir, undefined, true);
		expect(result.files[0].approval).toBe("proposed");
	});

	it("leaves approval undefined when it lies past the shallow head", async () => {
		const longDescription = "x".repeat(600);
		await writeFile(join(tempDir, ".aide"), `---\nscope: src\ndescription: ${longDescription}\napproval: proposed\n---\n`);
		const result = await scan(tempDir, undefined, true);
		expect(result.files[0].approval).toBeUndefined();
	});

	it("leaves approval undefined when the head cuts the approval line off", async () => {
		const padding = "x".repeat(500 - "---\nscope: ".length - "\napproval: prop".length);
		await writeFile(join(tempDir, ".aide"), `---\nscope: ${padding}\napproval: proposed\n---\n`);
		const result = await scan(tempDir, undefined, true);
		expect(result.files[0].approval).toBeUndefined();
	});

	it("reads broken YAML on a spec as unreadable (deep)", async () => {
		await writeFile(join(tempDir, ".aide"), "---\nscope: [unclosed\napproval: proposed\n---\n");
		const result = await scan(tempDir);
		expect(result.files[0].approval).toBe("unreadable");
	});

	it("reads an unclosed block on a spec as unreadable (deep)", async () => {
		await writeFile(join(tempDir, ".aide"), "---\nscope: src\napproval: proposed\n");
		const result = await scan(tempDir);
		expect(result.files[0].approval).toBe("unreadable");
	});

	describe("approval parity between deep and shallow", () => {
		const specs: [string, string, string | undefined][] = [
			["proposed", "---\nscope: src\napproval: proposed\n---\n", "proposed"],
			["approved", "---\nscope: src\napproval: approved\n---\n", "approved"],
			["quoted", '---\nscope: src\napproval: "proposed"\n---\n', "proposed"],
			["trailing comment", "---\nscope: src\napproval: proposed # draft\n---\n", "proposed"],
			["none", "---\nscope: src\n---\n", "approved"],
			["no frontmatter", "Plain prose spec\n", "approved"],
			["status: proposed without approval", "---\nscope: src\nstatus: proposed\n---\n", "approved"],
			["invalid", "---\nscope: src\napproval: maybe\n---\n", "unreadable"],
			["empty value", "---\nscope: src\napproval:\n---\n", "unreadable"],
			["duplicate key", "---\napproval: proposed\napproval: approved\n---\n", "unreadable"],
			["YAML list block", "---\napproval:\n  - proposed\n---\n", "unreadable"],
			["broken YAML beside approval: proposed", "---\nscope: [unclosed\napproval: proposed\n---\n", "unreadable"],
			["CRLF", "---\r\nscope: src\r\napproval: proposed\r\n---\r\n", "proposed"],
		];

		async function scanBoth(content: string) {
			await writeFile(join(tempDir, ".aide"), content);
			const deep = (await scan(tempDir)).files[0].approval;
			const shallow = (await scan(tempDir, undefined, true)).files[0].approval;
			return { deep, shallow };
		}

		it.each(specs)("reads %s the same deep and shallow", async (_label, content, expected) => {
			expect(content.length).toBeLessThan(500);
			const { deep, shallow } = await scanBoth(content);
			expect(deep).toBe(expected);
			expect(shallow).toBe(expected);
		});

		it.each(specs)("reads %s the same deep and shallow once body text takes the file past 500 characters", async (_label, content, expected) => {
			const { deep, shallow } = await scanBoth(`${content}\n${"body text ".repeat(80)}\n`);
			expect(deep).toBe(expected);
			expect(shallow).toBe(expected);
		});

		it.each([
			["approval: proposed", "---\nscope: a\napproval: proposed\n"],
			["approval: approved", "---\nscope: a\napproval: approved\n"],
			["no approval line", "---\nscope: a\n"],
		])("reads an unclosed block with %s as unreadable deep and shallow", async (_label, content) => {
			const { deep, shallow } = await scanBoth(content);
			expect(deep).toBe("unreadable");
			expect(shallow).toBe("unreadable");
		});
	});

	describe("approval at the shallow head boundary", () => {
		const opening = "---\napproval: proposed\n";

		it.each([
			["ASCII", "x"],
			["three-byte", "€"],
		])("reads an unclosed block of exactly 500 %s characters as unreadable and 501 as proposed (shallow)", async (_label, pad) => {
			await writeFile(join(tempDir, ".aide"), opening + pad.repeat(500 - opening.length));
			expect((await scan(tempDir, undefined, true)).files[0].approval).toBe("unreadable");

			await writeFile(join(tempDir, ".aide"), opening + pad.repeat(501 - opening.length));
			expect((await scan(tempDir, undefined, true)).files[0].approval).toBe("proposed");
		});

		it("never reads 500 three-byte whitespace characters before a block as approved (shallow)", async () => {
			await writeFile(join(tempDir, ".aide"), `${"　".repeat(500)}---\napproval: proposed\n---\n`);

			expect((await scan(tempDir, undefined, true)).files[0].approval).toBeUndefined();
			expect((await scan(tempDir)).files[0].approval).toBe("proposed");
		});
	});

	describe("alignment and work status keep their shallow answers on a short unclosed block", () => {
		it("reads alignment: aligned from an unclosed intent block", async () => {
			await writeFile(join(tempDir, ".aide"), "---\nscope: a\nalignment: aligned\n");
			expect((await scan(tempDir, undefined, true)).files[0].alignment).toBe("aligned");
		});

		it("reads status: approved from an unclosed plan block", async () => {
			await writeFile(join(tempDir, "plan.aide"), "---\nstatus: approved\n");
			expect((await scan(tempDir, undefined, true)).files[0].workStatus).toBe("approved");
		});
	});

	it("marks an intent spec that cannot be read as unreadable (deep)", async () => {
		await writeFile(join(tempDir, ".aide"), "---\nscope: src\n---\n");
		vi.mocked(fsPromises.readFile).mockRejectedValueOnce(new Error("EIO"));
		const result = await scan(tempDir);
		expect(result.files[0].approval).toBe("unreadable");
	});
});
