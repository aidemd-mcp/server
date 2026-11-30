import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { mkdtemp, mkdir, writeFile, readFile as realReadFile, rm } from "node:fs/promises";
import * as fsPromises from "node:fs/promises";
import { join } from "node:path";
import { tmpdir } from "node:os";
import inspect from "./index.js";

vi.mock("node:fs/promises", async (importOriginal) => {
	const actual = await importOriginal<typeof import("node:fs/promises")>();
	return { ...actual, readFile: vi.fn(actual.readFile) };
});

const { readFile: originalReadFile } = await vi.importActual<typeof import("node:fs/promises")>("node:fs/promises");

let tempDir: string;

beforeEach(async () => {
	vi.mocked(fsPromises.readFile).mockImplementation(originalReadFile as never);
	tempDir = await mkdtemp(join(tmpdir(), "aide-inspect-"));
});

afterEach(async () => {
	await rm(tempDir, { recursive: true, force: true });
});

function spec(lines: string[]): string {
	return ["---", ...lines, "---", "", "body", ""].join("\n");
}

async function put(rel: string, content: string | Buffer): Promise<string> {
	const abs = join(tempDir, rel);
	await mkdir(join(abs, ".."), { recursive: true });
	await writeFile(abs, content);
	return abs;
}

describe("inspect", () => {
	it("reports an empty folder as empty of specs and blockers", async () => {
		expect(await inspect({ dir: tempDir })).toEqual({ entries: [], specs: [], blockers: [], hasOwnSpec: false });
	});

	it("finds nested clean specs under both names, and an empty child folder blocks nothing", async () => {
		await put(".aide", spec(["alignment: unreviewed"]));
		await put("a/intent.aide", spec(["alignment: unreviewed"]));
		await mkdir(join(tempDir, "a", "empty"));
		const folder = await inspect({ dir: tempDir });
		expect(folder.blockers).toEqual([]);
		expect(folder.specs.map((found) => found.rel)).toEqual([".aide", "a/intent.aide"]);
		expect(folder.entries.map((entry) => entry.rel)).toEqual([".aide", "a", "a/empty", "a/intent.aide"]);
	});

	it("returns each spec's exact bytes and text", async () => {
		const content = spec(["alignment: unreviewed"]);
		await put(".aide", content);
		const [found] = (await inspect({ dir: tempDir })).specs;
		expect(found?.content).toBe(content);
		expect(found?.bytes.equals(Buffer.from(content, "utf8"))).toBe(true);
	});

	it("leaves every file as it was", async () => {
		const abs = await put(".aide", spec(["approval: proposed"]));
		const before = await realReadFile(abs);
		await inspect({ dir: tempDir });
		expect((await realReadFile(abs)).equals(before)).toBe(true);
	});

	it.each(["plan.aide", "brief.aide", "todo.aide"])("names %s whatever it records, and never opens it", async (name) => {
		const abs = await put(`m/${name}`, spec(["approval: approved", "status: completed"]));
		const folder = await inspect({ dir: tempDir });
		expect(folder.blockers).toEqual([{ path: `m/${name}`, why: name.replace(".aide", "") }]);
		expect(vi.mocked(fsPromises.readFile).mock.calls.map(([path]) => path)).not.toContain(abs);
	});

	it.each([
		["proposed", ["approval: proposed"], "proposed"],
		["approved", ["approval: approved"], "approved"],
		["quoted", ['approval: "proposed"'], "proposed"],
		["none", ["alignment: unreviewed"], "none"],
		["status: proposed without approval", ["status: proposed"], "none"],
		["invalid", ["approval: maybe"], "unreadable"],
		["empty", ["approval:"], "unreadable"],
		["broken YAML", ["approval: [unclosed", "key: : :"], "unreadable"],
	])("reads approval %s", async (_label, lines, expected) => {
		await put(".aide", spec(lines));
		const [found] = (await inspect({ dir: tempDir })).specs;
		expect(found?.approval).toBe(expected);
	});

	it("reads no frontmatter as none", async () => {
		await put(".aide", "just text\n");
		expect((await inspect({ dir: tempDir })).specs[0]?.approval).toBe("none");
	});

	it("reads an unclosed block as unreadable", async () => {
		await put(".aide", "---\napproval: approved\nno closing line\n");
		expect((await inspect({ dir: tempDir })).specs[0]?.approval).toBe("unreadable");
	});

	it("blocks a spec that is not valid UTF-8, and leaves it out of specs", async () => {
		await put("bad/.aide", Buffer.from([0x2d, 0x2d, 0x2d, 0x0a, 0xff, 0xfe, 0x0a]));
		await put("good/.aide", spec(["approval: proposed"]));
		const folder = await inspect({ dir: tempDir });
		expect(folder.blockers).toEqual([{ path: "bad/.aide", why: "unreadable" }]);
		expect(folder.specs.map((found) => found.rel)).toEqual(["good/.aide"]);
	});

	it("blocks a spec that cannot be read", async () => {
		const abs = await put(".aide", spec(["approval: proposed"]));
		vi.mocked(fsPromises.readFile).mockImplementation((async (path: string, ...rest: never[]) => {
			if (path === abs) throw Object.assign(new Error("denied"), { code: "EACCES" });
			return (originalReadFile as (...args: unknown[]) => unknown)(path, ...rest);
		}) as never);
		const folder = await inspect({ dir: tempDir });
		expect(folder.blockers).toEqual([{ path: ".aide", why: "unreadable" }]);
		expect(folder.specs).toEqual([]);
		expect(folder.hasOwnSpec).toBe(true);
	});

	it("tells hasOwnSpec apart: a spec directly in dir, or only deeper", async () => {
		await put("deep/.aide", spec(["approval: proposed"]));
		expect((await inspect({ dir: tempDir })).hasOwnSpec).toBe(false);
		await put("intent.aide", spec(["approval: proposed"]));
		expect((await inspect({ dir: tempDir })).hasOwnSpec).toBe(true);
	});

	it("reports several blockers at different depths", async () => {
		await put(".aide", spec(["approval: proposed"]));
		await put("a/notes.md", "x");
		await put("a/b/plan.aide", spec(["approval: proposed"]));
		await put("a/b/node_modules/pkg/index.js", "x");
		await put(".hidden/.aide", spec(["approval: proposed"]));
		const folder = await inspect({ dir: tempDir });
		expect(folder.blockers).toEqual([
			{ path: ".hidden", why: "hidden-folder" },
			{ path: "a/b/node_modules", why: "build-or-dependency" },
			{ path: "a/b/plan.aide", why: "plan" },
			{ path: "a/notes.md", why: "not-a-spec" },
		]);
		expect(folder.specs.map((found) => found.rel)).toEqual([".aide"]);
	});

	it("reports a missing dir as one unreadable blocker", async () => {
		const folder = await inspect({ dir: join(tempDir, "nowhere") });
		expect(folder.blockers).toEqual([{ path: ".", why: "unreadable" }]);
		expect(folder.specs).toEqual([]);
		expect(folder.hasOwnSpec).toBe(false);
	});
});
