import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { mkdtemp, writeFile, readdir, readFile, rm, stat, mkdir } from "node:fs/promises";
import { join } from "node:path";
import { tmpdir } from "node:os";
import scaffold, { ScaffoldInput } from "./index.js";
import parseFrontmatter from "@/util/parseFrontmatter/index.js";
import sessionTemplate from "./sessionTemplate/index.js";
import readGovernedValue from "@/util/governedValue/read/index.js";
import { GOVERNED_FIELDS } from "@/util/governedValue/fields/index.js";

const MODULE = "src/module";

let tempDir: string;
let moduleDir: string;

beforeEach(async () => {
	tempDir = await mkdtemp(join(tmpdir(), "aide-scaffold-"));
	moduleDir = join(tempDir, MODULE);
});

afterEach(async () => {
	await rm(tempDir, { recursive: true, force: true });
});

/** Gives MODULE the intent spec a plan needs beside it. */
async function seedSpec(): Promise<void> {
	await mkdir(moduleDir, { recursive: true });
	await writeFile(join(moduleDir, ".aide"), "intent spec");
}

describe("scaffold", () => {
	it("creates .aide for intent type when no research exists", async () => {
		const result = await scaffold(tempDir, MODULE, "intent");

		expect(result.isError).toBe(false);
		expect(result.text).toContain("Created .aide");
		const files = await readdir(moduleDir);
		expect(files).toContain(".aide");
	});

	it("creates intent.aide when research.aide already exists", async () => {
		await mkdir(moduleDir, { recursive: true });
		await writeFile(join(moduleDir, "research.aide"), "Research");

		const result = await scaffold(tempDir, MODULE, "intent");

		expect(result.isError).toBe(false);
		expect(result.text).toContain("Created intent.aide");
		const files = await readdir(moduleDir);
		expect(files).toContain("intent.aide");
		expect(files).toContain("research.aide");
	});

	it("creates research.aide and renames .aide to intent.aide", async () => {
		await mkdir(moduleDir, { recursive: true });
		await writeFile(join(moduleDir, ".aide"), "Original intent");

		const result = await scaffold(tempDir, MODULE, "research");

		expect(result.isError).toBe(false);
		expect(result.text).toContain("Renamed .aide → intent.aide");
		expect(result.isError).toBe(false);
		expect(result.text).toContain("Created research.aide");

		const files = await readdir(moduleDir);
		expect(files).toContain("intent.aide");
		expect(files).toContain("research.aide");
		expect(files).not.toContain(".aide");

		// Verify original content was preserved in rename
		const content = await readFile(join(moduleDir, "intent.aide"), "utf-8");
		expect(content).toBe("Original intent");
	});

	it("creates both files for type=both", async () => {
		const result = await scaffold(tempDir, MODULE, "both");

		expect(result.isError).toBe(false);
		expect(result.text).toContain("Created intent.aide");
		expect(result.isError).toBe(false);
		expect(result.text).toContain("Created research.aide");

		const files = await readdir(moduleDir);
		expect(files).toContain("intent.aide");
		expect(files).toContain("research.aide");
	});

	it("creates todo.aide for type=todo", async () => {
		const result = await scaffold(tempDir, ".", "todo");

		expect(result.isError).toBe(false);
		expect(result.text).toContain("Created todo.aide");
		const files = await readdir(tempDir);
		expect(files).toContain("todo.aide");

		const content = await readFile(join(tempDir, "todo.aide"), "utf-8");
		expect(content).toContain("QA Re-alignment Document");
		expect(content).toContain("description:");
	});

	it("intent template includes frontmatter with description and scope", async () => {
		await scaffold(tempDir, MODULE, "intent");

		const content = await readFile(join(moduleDir, ".aide"), "utf-8");
		expect(content).toContain("---");
		expect(content).toContain("scope:");
		expect(content).toContain("description:");
		expect(content).toContain("intent:");
		expect(content).toContain("outcomes:");
	});

	it("plan template carries status and intent and no description", async () => {
		await seedSpec();
		await scaffold(tempDir, MODULE, "plan");

		const content = await readFile(join(moduleDir, "plan.aide"), "utf-8");
		expect(content).toContain("status: proposed");
		expect(content).toContain("intent:");
		expect(content).not.toContain("description:");
	});

	it("creates directory if it does not exist", async () => {
		const subDir = join(tempDir, "new", "nested");

		await scaffold(tempDir, "new/nested", "intent");

		const files = await readdir(subDir);
		expect(files).toContain(".aide");
	});
});

const SKIP_TAIL = "it already exists and was left untouched";

describe("scaffold session type", () => {
	it("creates .aide/session.aide from the session template on an empty root", async () => {
		const result = await scaffold(tempDir, ".", "session");

		expect(result.isError).toBe(false);
		expect(result.text).toBe("Created .aide/session.aide");
		const content = await readFile(join(tempDir, ".aide", "session.aide"), "utf-8");
		expect(content).toBe(sessionTemplate);
	});

	it("lands at the project root for a nested directory and never creates that directory", async () => {
		const result = await scaffold(tempDir, "src/deep/nested", "session");

		expect(result.isError).toBe(false);
		expect(result.text).toBe("Created .aide/session.aide");
		expect(await readFile(join(tempDir, ".aide", "session.aide"), "utf-8")).toBe(sessionTemplate);
		await expect(stat(join(tempDir, "src"))).rejects.toMatchObject({ code: "ENOENT" });
	});

	it("lands at the project root for an absolute directory elsewhere and never creates it", async () => {
		const elsewhere = join(tempDir, "elsewhere", "absolute");

		const result = await scaffold(tempDir, elsewhere, "session");

		expect(result.isError).toBe(false);
		expect(result.text).toBe("Created .aide/session.aide");
		expect(await readFile(join(tempDir, ".aide", "session.aide"), "utf-8")).toBe(sessionTemplate);
		await expect(stat(join(tempDir, "elsewhere"))).rejects.toMatchObject({ code: "ENOENT" });
	});

	it("skips a filled existing session record and leaves its bytes identical", async () => {
		await mkdir(join(tempDir, ".aide"));
		const target = join(tempDir, ".aide", "session.aide");
		await writeFile(target, "filled session record\n");

		const result = await scaffold(tempDir, ".", "session");

		expect(result.isError).toBe(false);
		expect(result.text).toBe(`Skipped .aide/session.aide — ${SKIP_TAIL}`);
		expect(await readFile(target, "utf-8")).toBe("filled session record\n");
	});

	it("skips an existing byte-identical placeholder", async () => {
		await mkdir(join(tempDir, ".aide"));
		const target = join(tempDir, ".aide", "session.aide");
		await writeFile(target, sessionTemplate);

		const result = await scaffold(tempDir, ".", "session");

		expect(result.isError).toBe(false);
		expect(result.text).toBe(`Skipped .aide/session.aide — ${SKIP_TAIL}`);
		expect(await readFile(target, "utf-8")).toBe(sessionTemplate);
	});
});

describe("scaffold never overwrites", () => {
	it.each([
		["todo", "todo.aide", "."],
		["plan", "plan.aide", MODULE],
		["intent", ".aide", MODULE],
	] as const)("type=%s over a filled %s is skipped and unchanged", async (type, name, directory) => {
		const target = join(tempDir, directory, name);
		await mkdir(join(tempDir, directory), { recursive: true });
		if (type === "plan") await writeFile(join(tempDir, directory, ".aide"), "intent spec");
		await writeFile(target, "filled content");

		const result = await scaffold(tempDir, directory, type);

		expect(result.isError).toBe(false);
		expect(result.text).toContain(`Skipped ${name}`);
		expect(result.isError).toBe(false);
		expect(result.text).toContain("left untouched");
		expect(await readFile(target, "utf-8")).toBe("filled content");
	});

	it("type=intent over a filled intent.aide with research.aide present uses the plain skip line", async () => {
		await mkdir(moduleDir, { recursive: true });
		await writeFile(join(moduleDir, "intent.aide"), "filled intent");
		await writeFile(join(moduleDir, "research.aide"), "filled research");

		const result = await scaffold(tempDir, MODULE, "intent");

		expect(result.isError).toBe(false);
		expect(result.text).toBe(`Skipped intent.aide — ${SKIP_TAIL}`);
		expect(await readFile(join(moduleDir, "intent.aide"), "utf-8")).toBe("filled intent");
	});

	it("type=research over a filled research.aide is skipped, unchanged, and does not rename", async () => {
		await mkdir(moduleDir, { recursive: true });
		await writeFile(join(moduleDir, "research.aide"), "filled research");
		await writeFile(join(moduleDir, ".aide"), "filled intent");

		const result = await scaffold(tempDir, MODULE, "research");

		expect(result.isError).toBe(false);
		expect(result.text).toBe(`Skipped research.aide — ${SKIP_TAIL}`);
		expect(await readFile(join(moduleDir, "research.aide"), "utf-8")).toBe("filled research");
		expect(await readFile(join(moduleDir, ".aide"), "utf-8")).toBe("filled intent");
		expect(await readdir(moduleDir)).not.toContain("intent.aide");
	});

	it("type=intent into a folder holding only intent.aide creates no .aide and reports the cross-form skip", async () => {
		await mkdir(moduleDir, { recursive: true });
		await writeFile(join(moduleDir, "intent.aide"), "filled intent");

		const result = await scaffold(tempDir, MODULE, "intent");

		expect(result.isError).toBe(false);
		expect(result.text).toBe(
			"Skipped .aide — intent.aide already holds this folder's intent spec and was left untouched",
		);
		expect(await readdir(moduleDir)).toEqual(["intent.aide"]);
		expect(await readFile(join(moduleDir, "intent.aide"), "utf-8")).toBe("filled intent");
	});

	it("type=intent with research.aide and only .aide present reports the cross-form skip for intent.aide", async () => {
		await mkdir(moduleDir, { recursive: true });
		await writeFile(join(moduleDir, ".aide"), "filled intent");
		await writeFile(join(moduleDir, "research.aide"), "filled research");

		const result = await scaffold(tempDir, MODULE, "intent");

		expect(result.isError).toBe(false);
		expect(result.text).toBe(
			"Skipped intent.aide — .aide already holds this folder's intent spec and was left untouched",
		);
		expect(await readdir(moduleDir)).not.toContain("intent.aide");
	});

	it("type=both with both files filled returns two Skipped lines and changes nothing", async () => {
		await mkdir(moduleDir, { recursive: true });
		await writeFile(join(moduleDir, "intent.aide"), "filled intent");
		await writeFile(join(moduleDir, "research.aide"), "filled research");

		const result = await scaffold(tempDir, MODULE, "both");

		expect(result.isError).toBe(false);
		expect(result.text.split("\n")).toEqual([
			`Skipped intent.aide — ${SKIP_TAIL}`,
			`Skipped research.aide — ${SKIP_TAIL}`,
		]);
		expect(await readFile(join(moduleDir, "intent.aide"), "utf-8")).toBe("filled intent");
		expect(await readFile(join(moduleDir, "research.aide"), "utf-8")).toBe("filled research");
	});

	it.each(["intent", "research", "both", "todo", "plan", "session"] as const)(
		"type=%s returns plain text lines, never JSON",
		async (type) => {
			const directory = type === "plan" ? MODULE : ".";
			if (type === "plan") await seedSpec();
			const created = await scaffold(tempDir, directory, type);
			const skipped = await scaffold(tempDir, directory, type);

			expect(created.text.startsWith("{")).toBe(false);
			expect(skipped.text.startsWith("{")).toBe(false);
		},
	);
});

describe("scaffold plan refusal", () => {
	const refusal = (directory: string) =>
		`Refused plan.aide — ${directory} holds no intent spec (.aide or intent.aide); write the folder's intent spec first, then scaffold the plan`;

	it("refuses a missing folder and does not create it", async () => {
		const result = await scaffold(tempDir, "src/new", "plan");

		expect(result.isError).toBe(true);
		expect(result.text).toBe(refusal("src/new"));
		await expect(stat(join(tempDir, "src/new"))).rejects.toThrow();
	});

	it("refuses an existing empty folder and leaves it empty", async () => {
		await mkdir(moduleDir, { recursive: true });

		const result = await scaffold(tempDir, MODULE, "plan");

		expect(result.isError).toBe(true);
		expect(result.text).toBe(refusal(MODULE));
		expect(await readdir(moduleDir)).toEqual([]);
	});

	it("refuses a folder holding only research.aide", async () => {
		await mkdir(moduleDir, { recursive: true });
		await writeFile(join(moduleDir, "research.aide"), "Research");

		const result = await scaffold(tempDir, MODULE, "plan");

		expect(result.isError).toBe(true);
		expect(result.text).toBe(refusal(MODULE));
		expect(await readdir(moduleDir)).toEqual(["research.aide"]);
	});

	it("creates plan.aide in a folder holding .aide", async () => {
		await seedSpec();

		const result = await scaffold(tempDir, MODULE, "plan");
		expect(result.isError).toBe(false);
		expect(result.text).toBe("Created plan.aide");
	});

	it("creates plan.aide in a folder holding intent.aide and research.aide", async () => {
		await mkdir(moduleDir, { recursive: true });
		await writeFile(join(moduleDir, "intent.aide"), "intent spec");
		await writeFile(join(moduleDir, "research.aide"), "Research");

		const result = await scaffold(tempDir, MODULE, "plan");
		expect(result.isError).toBe(false);
		expect(result.text).toBe("Created plan.aide");
	});

	it("refuses a spec-less folder that already holds a filled plan.aide and leaves the plan unchanged", async () => {
		await mkdir(moduleDir, { recursive: true });
		await writeFile(join(moduleDir, "plan.aide"), "filled plan");

		const result = await scaffold(tempDir, MODULE, "plan");

		expect(result.isError).toBe(true);
		expect(result.text).toBe(refusal(MODULE));
		expect(await readFile(join(moduleDir, "plan.aide"), "utf-8")).toBe("filled plan");
	});

	it("does not mistake the .aide methodology folder at the project root for a spec", async () => {
		await mkdir(join(tempDir, ".aide"), { recursive: true });

		const result = await scaffold(tempDir, ".", "plan");

		expect(result.isError).toBe(true);
		expect(result.text).toBe(refusal("."));
		await expect(stat(join(tempDir, "plan.aide"))).rejects.toThrow();
	});

	it.each([
		["intent", [join(MODULE, ".aide")]],
		["research", [join(MODULE, "research.aide")]],
		["both", [join(MODULE, "intent.aide"), join(MODULE, "research.aide")]],
		["todo", [join(MODULE, "todo.aide")]],
		["session", [join(".aide", "session.aide")]],
	] as const)("does not leak: type=%s still creates its file in a spec-less folder", async (type, files) => {
		await scaffold(tempDir, MODULE, type);

		for (const file of files) await expect(stat(join(tempDir, file))).resolves.toBeDefined();
	});

	it("the refusal is one line of plain text, not JSON", async () => {
		const result = await scaffold(tempDir, MODULE, "plan");

		expect(result.text.includes("\n")).toBe(false);
		expect(result.text.startsWith("{")).toBe(false);
	});
});

describe("scaffold starting values", () => {
	const cases = [
		{ label: "intent (.aide)", type: "intent", directory: MODULE, file: ".aide", kind: "intent-spec" },
		{ label: "plan", type: "plan", directory: MODULE, file: "plan.aide", kind: "plan" },
		{ label: "todo", type: "todo", directory: ".", file: "todo.aide", kind: "todo" },
	] as const;

	it.each(cases)("a created $label starts at its kind's initial value", async ({ type, directory, file, kind }) => {
		if (type === "plan") await seedSpec();
		await scaffold(tempDir, directory, type);

		const read = readGovernedValue({ content: await readFile(join(tempDir, directory, file), "utf-8"), kind });

		expect(read).toMatchObject({
			status: "ok",
			current: { state: "set", value: GOVERNED_FIELDS[kind].initial },
			legacy: false,
		});
	});

	it("a created intent.aide starts at the intent spec's initial value", async () => {
		await mkdir(moduleDir, { recursive: true });
		await writeFile(join(moduleDir, "research.aide"), "Research");

		await scaffold(tempDir, MODULE, "intent");

		const read = readGovernedValue({
			content: await readFile(join(moduleDir, "intent.aide"), "utf-8"),
			kind: "intent-spec",
		});
		expect(read).toMatchObject({
			status: "ok",
			current: { state: "set", value: GOVERNED_FIELDS["intent-spec"].initial },
			legacy: false,
		});
	});

	it("a created research.aide and .aide/session.aide carry no alignment or status line", async () => {
		await scaffold(tempDir, MODULE, "research");
		await scaffold(tempDir, ".", "session");

		for (const file of [join(MODULE, "research.aide"), join(".aide", "session.aide")]) {
			const content = await readFile(join(tempDir, file), "utf-8");
			expect(content).not.toMatch(/^(alignment|status):/m);
		}
	});
});

describe("scaffold root intent spec", () => {
	const CREATED_LINE =
		"Created .aide/intent.aide (the project root intent spec always takes the explicit name)";
	const RENAMED_LINE =
		"Renamed .aide/.aide → .aide/intent.aide (the project root intent spec always takes the explicit name; its content is kept)";
	const SKIPPED_LINE = `Skipped .aide/intent.aide — ${SKIP_TAIL}`;

	let aideDir: string;

	beforeEach(async () => {
		aideDir = join(tempDir, ".aide");
	});

	/** Reads the intent template text through a fresh scaffold into a throwaway module folder. */
	async function readIntentTemplate(): Promise<string> {
		await scaffold(tempDir, "template-source", "both");
		return readFile(join(tempDir, "template-source", "intent.aide"), "utf-8");
	}

	it("creates .aide/intent.aide for directory .aide on a fresh project", async () => {
		const result = await scaffold(tempDir, ".aide", "intent");

		expect(result.isError).toBe(false);
		expect(result.text).toBe(CREATED_LINE);
		const created = await readFile(join(aideDir, "intent.aide"), "utf-8");
		expect(created).toBe(await readIntentTemplate());
		expect(await readdir(aideDir)).toEqual(["intent.aide"]);
	});

	it("treats directory . as the project's .aide folder on a fresh project", async () => {
		const result = await scaffold(tempDir, ".", "intent");

		expect(result.isError).toBe(false);
		expect(result.text).toBe(CREATED_LINE);
		expect((await stat(aideDir)).isDirectory()).toBe(true);
		expect(await readdir(aideDir)).toEqual(["intent.aide"]);
		expect(await readdir(tempDir)).not.toContain("intent.aide");
	});

	it("renames a bare .aide/.aide to intent.aide and keeps its content", async () => {
		await mkdir(aideDir);
		await writeFile(join(aideDir, ".aide"), "filled root body\n");

		const result = await scaffold(tempDir, ".aide", "intent");

		expect(result.isError).toBe(false);
		expect(result.text).toBe(RENAMED_LINE);
		expect(await readFile(join(aideDir, "intent.aide"), "utf-8")).toBe("filled root body\n");
		expect(await readdir(aideDir)).not.toContain(".aide");
	});

	it("skips when intent.aide exists, even beside a bare .aide, and changes nothing", async () => {
		await mkdir(aideDir);
		await writeFile(join(aideDir, ".aide"), "bare body");
		await writeFile(join(aideDir, "intent.aide"), "explicit body");

		const result = await scaffold(tempDir, ".aide", "intent");

		expect(result.isError).toBe(false);
		expect(result.text).toBe(SKIPPED_LINE);
		expect(await readFile(join(aideDir, ".aide"), "utf-8")).toBe("bare body");
		expect(await readFile(join(aideDir, "intent.aide"), "utf-8")).toBe("explicit body");
	});

	it("renames a bare .aide/.aide even when research.aide is present", async () => {
		await mkdir(aideDir);
		await writeFile(join(aideDir, ".aide"), "root body");
		await writeFile(join(aideDir, "research.aide"), "root research");

		const result = await scaffold(tempDir, ".aide", "intent");

		expect(result.isError).toBe(false);
		expect(result.text).toBe(RENAMED_LINE);
		expect(await readFile(join(aideDir, "intent.aide"), "utf-8")).toBe("root body");
		expect(await readFile(join(aideDir, "research.aide"), "utf-8")).toBe("root research");
	});

	it("a created root intent.aide starts at the intent spec's initial value", async () => {
		await scaffold(tempDir, ".aide", "intent");

		const read = readGovernedValue({
			content: await readFile(join(aideDir, "intent.aide"), "utf-8"),
			kind: "intent-spec",
		});
		expect(read).toMatchObject({
			status: "ok",
			current: { state: "set", value: GOVERNED_FIELDS["intent-spec"].initial },
			legacy: false,
		});
	});

	it("type=research at . leaves a populated .aide folder intact and creates .aide/research.aide", async () => {
		await mkdir(aideDir);
		await writeFile(join(aideDir, "session.aide"), "session text");

		const result = await scaffold(tempDir, ".", "research");

		expect(result.isError).toBe(false);
		expect(result.text).toBe("Created research.aide");
		expect((await stat(aideDir)).isDirectory()).toBe(true);
		expect(await readFile(join(aideDir, "session.aide"), "utf-8")).toBe("session text");
		expect(await readdir(aideDir)).toContain("research.aide");
		expect(await readdir(tempDir)).not.toContain("intent.aide");
	});

	it("type=both at . creates .aide/intent.aide and .aide/research.aide", async () => {
		const result = await scaffold(tempDir, ".", "both");

		expect(result.isError).toBe(false);
		expect(result.text.split("\n")).toEqual(["Created intent.aide", "Created research.aide"]);
		expect((await readdir(aideDir)).sort()).toEqual(["intent.aide", "research.aide"]);
	});

	it("a module folder holding a directory named .aide is not renamed by type=research", async () => {
		await mkdir(join(moduleDir, ".aide"), { recursive: true });

		const result = await scaffold(tempDir, MODULE, "research");

		expect(result.isError).toBe(false);
		expect(result.text).toBe("Created research.aide");
		expect((await stat(join(moduleDir, ".aide"))).isDirectory()).toBe(true);
		expect((await readdir(moduleDir)).sort()).toEqual([".aide", "research.aide"]);
	});
});

describe("scaffold approval starting value", () => {
	/** Scaffolds an intent spec by one route and returns the file's text. */
	async function createSpec(route: "dot" | "intent" | "both" | "root"): Promise<string> {
		if (route === "dot") {
			await scaffold(tempDir, MODULE, "intent");
			return readFile(join(moduleDir, ".aide"), "utf-8");
		}
		if (route === "intent") {
			await mkdir(moduleDir, { recursive: true });
			await writeFile(join(moduleDir, "research.aide"), "Research");
			await scaffold(tempDir, MODULE, "intent");
			return readFile(join(moduleDir, "intent.aide"), "utf-8");
		}
		if (route === "both") {
			await scaffold(tempDir, MODULE, "both");
			return readFile(join(moduleDir, "intent.aide"), "utf-8");
		}
		await scaffold(tempDir, ".", "intent");
		return readFile(join(tempDir, ".aide", "intent.aide"), "utf-8");
	}

	it.each(["dot", "intent", "both", "root"] as const)(
		"an intent spec created through %s reads unreviewed and proposed",
		async (route) => {
			const content = await createSpec(route);

			expect(readGovernedValue({ content, kind: "intent-spec" })).toMatchObject({
				status: "ok",
				current: { state: "set", value: "unreviewed" },
			});
			expect(readGovernedValue({ content, kind: "intent-spec", field: "approval" })).toMatchObject({
				status: "ok",
				current: { state: "set", value: "proposed" },
			});
		},
	);

	it.each(["dot", "intent", "both", "root"] as const)(
		"approval is the line after alignment and within the first 500 characters (%s)",
		async (route) => {
			const lines = (await createSpec(route)).split("\n");
			const alignment = lines.indexOf("alignment: unreviewed");

			expect(alignment).toBeGreaterThan(-1);
			expect(lines[alignment + 1]).toBe("approval: proposed");
			expect(lines.join("\n").indexOf("approval: proposed")).toBeLessThan(500);
		},
	);

	it("research and session files hold no alignment, status or approval line", async () => {
		await scaffold(tempDir, MODULE, "research");
		await scaffold(tempDir, ".", "session");

		for (const file of [join(MODULE, "research.aide"), join(".aide", "session.aide")]) {
			expect(await readFile(join(tempDir, file), "utf-8")).not.toMatch(/^(alignment|status|approval):/m);
		}
	});

	it("a renamed existing spec keeps its content and gains no approval line", async () => {
		await mkdir(moduleDir, { recursive: true });
		const original = "---\nscope: src/module\nalignment: aligned\n---\n\nbody\n";
		await writeFile(join(moduleDir, ".aide"), original);

		await scaffold(tempDir, MODULE, "research");

		expect(await readFile(join(moduleDir, "intent.aide"), "utf-8")).toBe(original);
	});
});

describe("scaffold plan approval gate", () => {
	const spec = (approval: string | null) =>
		`---\nscope: src/module\nalignment: unreviewed\n${approval === null ? "" : `approval: ${approval}\n`}---\n\n## Context\n`;
	const proposedRefusal = (name: string) =>
		`Refused plan.aide — the intent spec in ${MODULE} (${name}) is still proposed; have it approved first, then scaffold the plan`;
	const unreadableRefusal = (name: string) =>
		`Refused plan.aide — the approval of the intent spec in ${MODULE} (${name}) cannot be read; correct it first, then scaffold the plan`;

	async function seed(name: string, content: string): Promise<void> {
		await mkdir(moduleDir, { recursive: true });
		await writeFile(join(moduleDir, name), content);
	}

	it.each([".aide", "intent.aide"])("creates the plan beside an approved %s", async (name) => {
		await seed(name, spec("approved"));

		const result = await scaffold(tempDir, MODULE, "plan");
		expect(result.isError).toBe(false);
		expect(result.text).toBe("Created plan.aide");
	});

	it.each([".aide", "intent.aide"])("creates the plan beside a %s with no approval line", async (name) => {
		await seed(name, spec(null));

		const result = await scaffold(tempDir, MODULE, "plan");
		expect(result.isError).toBe(false);
		expect(result.text).toBe("Created plan.aide");
	});

	it("creates the plan beside a frontmatter-less spec", async () => {
		await seedSpec();

		const result = await scaffold(tempDir, MODULE, "plan");
		expect(result.isError).toBe(false);
		expect(result.text).toBe("Created plan.aide");
	});

	it.each([".aide", "intent.aide"])("refuses a proposed %s and creates nothing", async (name) => {
		await seed(name, spec("proposed"));

		const result = await scaffold(tempDir, MODULE, "plan");
		expect(result.isError).toBe(true);
		expect(result.text).toBe(proposedRefusal(name));
		expect(await readdir(moduleDir)).toEqual([name]);
	});

	it.each([
		["an invalid value", "---\napproval: maybe\n---\n"],
		["broken YAML", "---\napproval: [unclosed\n---\n"],
		["an unclosed block", "---\nalignment: unreviewed\napproval: approved\n"],
	])("refuses a spec with %s and creates nothing", async (_label, content) => {
		await seed(".aide", content);

		const result = await scaffold(tempDir, MODULE, "plan");
		expect(result.isError).toBe(true);
		expect(result.text).toBe(unreadableRefusal(".aide"));
		expect(await readdir(moduleDir)).toEqual([".aide"]);
	});

	it("refuses beside a proposed spec and leaves an existing plan untouched", async () => {
		await seed(".aide", spec("proposed"));
		await writeFile(join(moduleDir, "plan.aide"), "filled plan");

		const result = await scaffold(tempDir, MODULE, "plan");
		expect(result.isError).toBe(true);
		expect(result.text).toBe(proposedRefusal(".aide"));
		expect(await readFile(join(moduleDir, "plan.aide"), "utf-8")).toBe("filled plan");
	});

	it.each(["todo", "research", "intent", "both"] as const)(
		"a proposed spec does not affect type=%s",
		async (type) => {
			await seed(".aide", spec("proposed"));

			const result = await scaffold(tempDir, MODULE, type);

			expect(result.text).not.toContain("Refused");
		},
	);
});

describe("scaffold passed frontmatter", () => {
	const PASSED = {
		scope: "src/module",
		description: "Scores leads: 0 to 100",
		intent: "Scores every lead from its audit signals.",
		outcomes: { desired: ["Every lead gets a score"], undesired: ["A score outside 0 to 100"] },
	};

	/** The text of an intent spec created by one route with fields passed. */
	async function createSpec(route: "dot" | "intent" | "both" | "root", fields: object): Promise<string> {
		if (route === "dot") {
			await scaffold(tempDir, MODULE, "intent", fields);
			return readFile(join(moduleDir, ".aide"), "utf-8");
		}
		if (route === "intent") {
			await mkdir(moduleDir, { recursive: true });
			await writeFile(join(moduleDir, "research.aide"), "Research");
			await scaffold(tempDir, MODULE, "intent", fields);
			return readFile(join(moduleDir, "intent.aide"), "utf-8");
		}
		if (route === "both") {
			await scaffold(tempDir, MODULE, "both", fields);
			return readFile(join(moduleDir, "intent.aide"), "utf-8");
		}
		await scaffold(tempDir, ".", "intent", fields);
		return readFile(join(tempDir, ".aide", "intent.aide"), "utf-8");
	}

	/** The intent template text, read from a fresh scaffold with nothing passed. */
	async function blankSpec(): Promise<string> {
		await scaffold(tempDir, "blank-source", "both");
		return readFile(join(tempDir, "blank-source", "intent.aide"), "utf-8");
	}

	it.each(["dot", "intent", "both", "root"] as const)(
		"an intent spec created through %s holds the passed description and the template on every other line",
		async (route) => {
			const blank = (await blankSpec()).split("\n");
			const filled = (await createSpec(route, { description: "Scores leads" })).split("\n");

			expect(filled).toHaveLength(blank.length);
			const changed = filled.flatMap((line, index) => (line === blank[index] ? [] : [index]));
			expect(changed).toEqual([blank.findIndex((line) => line.startsWith("description:"))]);
			expect(filled[changed[0]]).toBe("description: Scores leads");
		},
	);

	it.each(["dot", "intent", "both", "root"] as const)(
		"an intent spec created through %s reads every passed field back and stays unreviewed and proposed",
		async (route) => {
			const content = await createSpec(route, PASSED);

			expect(parseFrontmatter(content).frontmatter).toMatchObject(PASSED);
			expect(readGovernedValue({ content, kind: "intent-spec" })).toMatchObject({
				status: "ok",
				current: { state: "set", value: "unreviewed" },
			});
			expect(readGovernedValue({ content, kind: "intent-spec", field: "approval" })).toMatchObject({
				status: "ok",
				current: { state: "set", value: "proposed" },
			});
		},
	);

	it("a plan holds a passed intent and stays proposed", async () => {
		await seedSpec();
		await scaffold(tempDir, MODULE, "plan", { intent: "Builds the thing: carefully" });

		const content = await readFile(join(moduleDir, "plan.aide"), "utf-8");
		expect(parseFrontmatter(content).frontmatter?.intent).toBe("Builds the thing: carefully");
		expect(readGovernedValue({ content, kind: "plan" })).toMatchObject({
			status: "ok",
			current: { state: "set", value: GOVERNED_FIELDS.plan.initial },
		});
	});

	it("a todo list holds a passed description and stays proposed", async () => {
		await scaffold(tempDir, ".", "todo", { description: "Two gaps found" });

		const content = await readFile(join(tempDir, "todo.aide"), "utf-8");
		expect(parseFrontmatter(content).frontmatter?.description).toBe("Two gaps found");
		expect(readGovernedValue({ content, kind: "todo" })).toMatchObject({
			status: "ok",
			current: { state: "set", value: GOVERNED_FIELDS.todo.initial },
		});
	});

	it("a session record and a research file created with fields passed are byte-identical to ones created without", async () => {
		await scaffold(tempDir, "plain", "research");
		await scaffold(tempDir, "plain", "session");
		const other = await mkdtemp(join(tmpdir(), "aide-scaffold-"));
		try {
			await scaffold(other, "plain", "research", PASSED);
			await scaffold(other, "plain", "session", PASSED);

			for (const file of [join("plain", "research.aide"), join(".aide", "session.aide")]) {
				expect(await readFile(join(other, file), "utf-8")).toBe(await readFile(join(tempDir, file), "utf-8"));
			}
		} finally {
			await rm(other, { recursive: true, force: true });
		}
	});

	it("an existing spec is skipped unchanged when fields are passed", async () => {
		await mkdir(moduleDir, { recursive: true });
		await writeFile(join(moduleDir, ".aide"), "filled spec");

		const result = await scaffold(tempDir, MODULE, "intent", PASSED);

		expect(result.isError).toBe(false);
		expect(result.text).toBe(`Skipped .aide — ${SKIP_TAIL}`);
		expect(await readFile(join(moduleDir, ".aide"), "utf-8")).toBe("filled spec");
	});

	it("ScaffoldInput accepts directory and type alone", () => {
		expect(ScaffoldInput.safeParse({ directory: MODULE, type: "intent" }).success).toBe(true);
	});

	it("ScaffoldInput strips a passed alignment, approval and status", () => {
		const parsed = ScaffoldInput.parse({
			directory: MODULE,
			type: "intent",
			alignment: "aligned",
			approval: "approved",
			status: "approved",
		});

		expect(parsed).not.toHaveProperty("alignment");
		expect(parsed).not.toHaveProperty("approval");
		expect(parsed).not.toHaveProperty("status");
	});
});
