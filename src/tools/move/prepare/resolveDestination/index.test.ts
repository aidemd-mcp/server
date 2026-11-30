import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { existsSync } from "node:fs";
import { mkdir, mkdtemp, realpath, rm, stat, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
vi.mock("node:fs/promises", async (importOriginal) => {
	const actual = await importOriginal<typeof import("node:fs/promises")>();
	return { ...actual, realpath: vi.fn(actual.realpath), lstat: vi.fn(actual.lstat), stat: vi.fn(actual.stat) };
});

import { lstat as lstatMock, realpath as realpathMock, stat as statMock } from "node:fs/promises";
import resolveDestination from "./index.js";

let base: string;
let root: string;
let outside: string;
let source: { abs: string; rel: string };
let caseInsensitive = false;
let inside = false;
let leaves = false;
let toAide = false;

async function tryLink(target: string, path: string): Promise<boolean> {
	try {
		await symlink(target, path, "junction");
		return true;
	} catch {
		return false;
	}
}

beforeAll(async () => {
	base = await realpath(await mkdtemp(join(tmpdir(), "move-destination-")));
	root = join(base, "project");
	outside = join(base, "elsewhere");
	await mkdir(join(root, "src", "tools", "Move", "child"), { recursive: true });
	await mkdir(join(root, "src", "area"), { recursive: true });
	await mkdir(join(root, "src", "other", "deep"), { recursive: true });
	await mkdir(join(root, ".aide"), { recursive: true });
	await mkdir(outside, { recursive: true });
	await writeFile(join(root, "src", "a-file.txt"), "x");
	source = { abs: join(root, "src", "tools", "Move"), rel: "src/tools/Move" };
	caseInsensitive = await stat(join(root, "src", "tools", "move")).then(
		() => true,
		() => false,
	);
	inside = await tryLink(join(root, "src", "other"), join(root, "src", "stays"));
	leaves = await tryLink(outside, join(root, "src", "escapes"));
	toAide = await tryLink(join(root, ".aide"), join(root, "src", "to-aide"));
});

afterAll(async () => {
	await rm(base, { recursive: true, force: true });
});

function refusal(kind: string) {
	return { kind: "refused", refusal: { kind } };
}

describe("resolveDestination refusals", () => {
	it.each([
		["a hidden folder on the way", "src/.hidden/x", "destination-reserved"],
		["a dot-prefixed name", "src/.x", "destination-reserved"],
		["node_modules", "src/node_modules/x", "destination-reserved"],
		["dist in another letter case", "src/DIST/x", "destination-reserved"],
		["build as the last name", "src/build", "destination-reserved"],
		["the .aide folder", ".aide/x", "destination-reserved"],
		["a colon", "src/a:b", "destination-name"],
		["a question mark", "src/what?", "destination-name"],
		["an asterisk", "src/a*b", "destination-name"],
		["a pipe", "src/a|b", "destination-name"],
		["a quote", 'src/a"b', "destination-name"],
		["angle brackets", "src/<a>", "destination-name"],
		["a control character", "src/a\u0001b", "destination-name"],
		["a trailing dot", "src/name.", "destination-name"],
		["a trailing space", "src/name ", "destination-name"],
		["a folder that exists", "src/area", "destination-exists"],
		["a file that exists", "src/a-file.txt", "destination-exists"],
		["the project root", ".", "destination-exists"],
		["the source itself under its own name", "src/tools/Move", "destination-same"],
		["a place inside the source", "src/tools/Move/new", "destination-inside"],
		["a deep place inside the source", "src/tools/Move/child/x/y", "destination-inside"],
		["a place under a file", "src/a-file.txt/new", "destination-under-file"],
		["a deeper place under a file", "src/a-file.txt/a/b", "destination-under-file"],
		["a parent path", "..", "destination-outside"],
		["a sibling of the root", "../elsewhere/x", "destination-outside"],
	])("refuses %s", async (_label, to, kind) => {
		expect(await resolveDestination({ root, to, source })).toEqual(refusal(kind));
	});

	it("refuses an absolute path outside the project", async () => {
		expect(await resolveDestination({ root, to: join(outside, "x"), source })).toEqual(refusal("destination-outside"));
	});

	it("refuses the same name with a differently cased parent as the same place", async () => {
		if (!caseInsensitive) return;
		expect(await resolveDestination({ root, to: "SRC/tools/move", source })).toEqual(refusal("destination-same"));
	});

	it.runIf(process.platform === "win32")("refuses a Windows device-style colon in a middle segment", async () => {
		expect(await resolveDestination({ root, to: "src/a:b/c", source })).toEqual(refusal("destination-name"));
	});
});

describe("resolveDestination ok", () => {
	it("accepts a new name beside the source", async () => {
		expect(await resolveDestination({ root, to: "src/tools/Renamed", source })).toEqual({
			kind: "ok",
			abs: join(root, "src", "tools", "Renamed"),
			rel: "src/tools/Renamed",
			caseOnly: false,
			newFolders: [],
		});
	});

	it("accepts an existing parent and reports no new folders", async () => {
		const result = await resolveDestination({ root, to: "src/area/Move", source });
		expect(result).toEqual({
			kind: "ok",
			abs: join(root, "src", "area", "Move"),
			rel: "src/area/Move",
			caseOnly: false,
			newFolders: [],
		});
	});

	it("lists every missing level above the destination, outermost first", async () => {
		const result = await resolveDestination({ root, to: "src/new/one/two/Move", source });
		expect(result).toEqual({
			kind: "ok",
			abs: join(root, "src", "new", "one", "two", "Move"),
			rel: "src/new/one/two/Move",
			caseOnly: false,
			newFolders: ["src/new", "src/new/one", "src/new/one/two"],
		});
	});

	it("lists missing levels directly under the project root", async () => {
		const result = await resolveDestination({ root, to: "fresh/deeper/Move", source });
		expect(result).toMatchObject({ kind: "ok", rel: "fresh/deeper/Move", newFolders: ["fresh", "fresh/deeper"] });
	});

	it("accepts a destination directly under the project root", async () => {
		const result = await resolveDestination({ root, to: "Moved", source });
		expect(result).toMatchObject({ kind: "ok", rel: "Moved", newFolders: [] });
	});

	it("accepts an absolute path inside the project", async () => {
		const result = await resolveDestination({ root, to: join(root, "src", "area", "Move"), source });
		expect(result).toMatchObject({ kind: "ok", rel: "src/area/Move" });
	});

	it("accepts a trailing separator", async () => {
		const result = await resolveDestination({ root, to: "src/area/Move/", source });
		expect(result).toMatchObject({ kind: "ok", rel: "src/area/Move", newFolders: [] });
	});

	it("accepts a name that merely looks like a build folder", async () => {
		const result = await resolveDestination({ root, to: "src/distance/Move", source });
		expect(result).toMatchObject({ kind: "ok", newFolders: ["src/distance"] });
	});

	it("accepts a destination through a junction that stays inside the project, by its real place", async () => {
		if (!inside) return;
		const result = await resolveDestination({ root, to: "src/stays/Move", source });
		expect(result).toMatchObject({ kind: "ok", rel: "src/other/Move", newFolders: [] });
	});

	it("refuses a destination through a junction that leaves the project", async () => {
		if (!leaves) return;
		expect(await resolveDestination({ root, to: "src/escapes/Move", source })).toEqual(refusal("destination-outside"));
	});

	it("accepts a case-only rename beside the source on a case-insensitive disk", async () => {
		if (!caseInsensitive) return;
		const result = await resolveDestination({ root, to: "src/tools/move", source });
		expect(result).toEqual({
			kind: "ok",
			abs: join(root, "src", "tools", "move"),
			rel: "src/tools/move",
			caseOnly: true,
			newFolders: [],
		});
	});
});

describe("resolveDestination device names", () => {
	const DEVICES = ["CON", "PRN", "AUX", "NUL", "CONIN$", "CONOUT$", "COM1", "COM²", "LPT9", "LPT³"];

	it.each(DEVICES.flatMap((name) => [name, name.toLowerCase()]))("refuses %s as the last segment", async (name) => {
		expect(await resolveDestination({ root, to: `src/${name}`, source })).toEqual(refusal("destination-name"));
	});

	it.each([
		["the first segment", "con/x"],
		["a middle segment", "src/nul/x"],
		["a name with an extension", "src/con.txt"],
		["a name with several extensions", "src/nul.tar.gz"],
		["a name with a trailing dot", "src/con."],
		["a name with trailing spaces before an extension", "src/con .txt"],
		["a mixed-case name", "src/Aux"],
		["a superscript port number with an extension", "src/LPT³.x"],
	])("refuses %s", async (_label, to) => {
		expect(await resolveDestination({ root, to, source })).toEqual(refusal("destination-name"));
	});

	it("refuses a backslash inside a segment, which is one name that Windows cannot hold", async () => {
		expect(await resolveDestination({ root, to: "src\\CON", source })).toEqual(refusal("destination-name"));
	});

	it("keeps destination-reserved first when a hidden segment comes before a device name", async () => {
		expect(await resolveDestination({ root, to: ".x/con", source })).toEqual(refusal("destination-reserved"));
	});

	it.each(["console", "com", "com10", "lpt12", "conin", "nul-x", "x.con", "auxiliary", "comA"])("accepts %s", async (name) => {
		expect(await resolveDestination({ root, to: `src/${name}`, source })).toMatchObject({ kind: "ok", rel: `src/${name}` });
	});

	it("judges a destination through a junction inside the project by its real place too", async () => {
		if (!inside) return;
		expect(await resolveDestination({ root, to: "src/stays/con", source })).toEqual(refusal("destination-name"));
	});

	it("refuses a destination through a link that leads into .aide as reserved", async () => {
		if (!toAide) return;
		expect(await resolveDestination({ root, to: "src/to-aide/x", source })).toEqual(refusal("destination-reserved"));
	});
});

describe("resolveDestination paths that cannot be named or looked up", () => {
	const MARK = "eio-mark";
	let real: typeof import("node:fs/promises");

	beforeAll(async () => {
		real = await vi.importActual<typeof import("node:fs/promises")>("node:fs/promises");
	});

	afterEach(() => {
		vi.mocked(realpathMock).mockImplementation(real.realpath);
		vi.mocked(lstatMock).mockImplementation(real.lstat);
		vi.mocked(statMock).mockImplementation(real.stat);
	});

	it.each([
		["a NUL inside the root", "src/a\u0000b"],
		["a NUL in a path that leaves the root", "../elsewhere/x\u0000"],
		["one 300-character segment", `src/${"a".repeat(300)}`],
		["one 255-character segment with a trailing 256th", `src/${"a".repeat(256)}/x`],
		["one 40000-character segment", "a".repeat(40_000)],
	])("refuses %s as destination-name before any filesystem call", async (_label, to) => {
		vi.mocked(realpathMock).mockClear();
		vi.mocked(lstatMock).mockClear();
		vi.mocked(statMock).mockClear();
		expect(await resolveDestination({ root, to, source })).toEqual(refusal("destination-name"));
		expect(realpathMock).not.toHaveBeenCalled();
		expect(lstatMock).not.toHaveBeenCalled();
		expect(statMock).not.toHaveBeenCalled();
	});

	it("accepts a 255-character segment", async () => {
		const to = `src/${"a".repeat(255)}`;
		expect(await resolveDestination({ root, to, source })).toMatchObject({ kind: "ok", rel: to });
	});

	it("answers a 40000-character path of short segments with a refusal and never throws", async () => {
		const result = await resolveDestination({ root, to: "a/".repeat(20_000), source });
		expect(result.kind).toBe("refused");
	});

	it.each([
		["realpath", `src/${MARK}`],
		["lstat", `src/${MARK}/x`],
		["stat", `src/${MARK}`],
	] as const)("refuses a destination whose %s fails with EIO as destination-unreadable", async (name, to) => {
		await mkdir(join(root, "src", MARK), { recursive: true });
		const eio = (path: unknown) => String(path).includes(MARK);
		const fail = () => Promise.reject(Object.assign(new Error("input/output error"), { code: "EIO" }));
		if (name === "realpath") vi.mocked(realpathMock).mockImplementation(((path: never) => (eio(path) ? fail() : real.realpath(path))) as never);
		if (name === "lstat") vi.mocked(lstatMock).mockImplementation(((path: never) => (eio(path) ? fail() : real.lstat(path))) as never);
		if (name === "stat") vi.mocked(statMock).mockImplementation(((path: never, ...rest: never[]) => (eio(path) ? fail() : real.stat(path, ...rest))) as never);
		if (name === "lstat") await rm(join(root, "src", MARK), { recursive: true });
		await expect(resolveDestination({ root, to, source })).resolves.toEqual(refusal("destination-unreadable"));
	});
});

/** Every spelling of a destination that leaves the root's volume, built for this machine's drives. */
function buildOtherVolumes(): { label: string; path: string }[] {
	const own = tmpdir().slice(0, 1).toUpperCase();
	const letters = "ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("");
	const absent = [...letters].reverse().find((letter) => !existsSync(`${letter}:\\`)) ?? "Z";
	const present = letters.find((letter) => letter !== own && existsSync(`${letter}:\\`));
	const rows = [
		{ label: "an absent drive", path: `${absent}:/x` },
		{ label: "an absent drive without a separator", path: `${absent}:x` },
		{ label: "an absent drive verbatim", path: `${absent}:\\x` },
		{ label: "a device spelling of the root drive", path: `\\\\.\\${own}:\\x` },
		{ label: "a device name", path: "\\\\.\\NUL" },
		{ label: "a share", path: "\\\\nohost\\share\\x" },
		{ label: "a share with forward slashes", path: "//nohost/share/x" },
		{ label: "a verbatim UNC share", path: "\\\\?\\UNC\\nohost\\share\\x" },
	];
	return present === undefined ? rows : [...rows, { label: "an existing other drive", path: `${present}:/x` }];
}

describe("resolveDestination on another volume", () => {
	beforeEach(() => {
		vi.mocked(realpathMock).mockClear();
		vi.mocked(lstatMock).mockClear();
		vi.mocked(statMock).mockClear();
	});

	describe.runIf(process.platform === "win32")("on Windows", () => {
		it.each(buildOtherVolumes().map(({ label, path }) => [label, path]))(
			"refuses %s (%s) as destination-outside before any filesystem call",
			async (_label, to) => {
				expect(await resolveDestination({ root, to, source })).toEqual(refusal("destination-outside"));
				expect(realpathMock).not.toHaveBeenCalled();
				expect(lstatMock).not.toHaveBeenCalled();
				expect(statMock).not.toHaveBeenCalled();
			},
		);
	});

	it.each([
		["a share", "\\\\host\\share\\x"],
		["an unmapped drive", "Q:/x"],
	])("refuses %s as a destination", async (_label, to) => {
		const kind = process.platform === "win32" ? "destination-outside" : "destination-name";
		expect(await resolveDestination({ root, to, source })).toEqual(refusal(kind));
	});
});
