import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { mkdtemp, mkdir, writeFile, readFile, readdir, realpath, rm, stat } from "node:fs/promises";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { existsSync } from "node:fs";

vi.setConfig({ testTimeout: 30_000 });

vi.mock("@/service/observer/event/record/move/index.js", () => ({
	default: vi.fn(async () => ({ logged: "written", delivered: false })),
}));

/** Which lookup fails with EIO for any path holding the marker; null fails none. */
const eio: { fn: "realpath" | "lstat" | "stat" | null } = { fn: null };
const EIO_MARK = "eio-mark";

vi.mock("node:fs/promises", async (importOriginal) => {
	const actual = await importOriginal<typeof import("node:fs/promises")>();
	const failing = <T extends (...args: never[]) => unknown>(name: "realpath" | "lstat" | "stat", real: T): T =>
		(async (...args: never[]) => {
			if (eio.fn === name && String(args[0]).includes(EIO_MARK)) {
				throw Object.assign(new Error("input/output error"), { code: "EIO" });
			}
			return real(...args);
		}) as unknown as T;
	return {
		...actual,
		realpath: failing("realpath", actual.realpath),
		lstat: failing("lstat", actual.lstat),
		stat: failing("stat", actual.stat),
	};
});

vi.mock("./carryOut/index.js", async (importOriginal) => {
	const actual = await importOriginal<typeof import("./carryOut/index.js")>();
	return { default: vi.fn(actual.default) };
});

import recordMove from "@/service/observer/event/record/move/index.js";
import scan from "@/util/scan/index.js";
import carryOut from "./carryOut/index.js";
import formatResult from "./formatResult/index.js";
import move from "./index.js";

const record = vi.mocked(recordMove);
const carry = vi.mocked(carryOut);

let root: string;

beforeEach(async () => {
	eio.fn = null;
	record.mockClear();
	root = await realpath(await mkdtemp(join(tmpdir(), "aide-move-tool-")));
});

afterEach(async () => {
	await rm(root, { recursive: true, force: true });
});

async function put(rel: string, content: string): Promise<void> {
	const abs = join(root, rel);
	await mkdir(join(abs, ".."), { recursive: true });
	await writeFile(abs, content);
}

/** Every path under the root with its bytes (folders as null). */
async function snapshot(): Promise<Map<string, string | null>> {
	const seen = new Map<string, string | null>();
	async function walk(dir: string, prefix: string): Promise<void> {
		for (const dirent of await readdir(dir, { withFileTypes: true })) {
			const rel = prefix === "" ? dirent.name : `${prefix}/${dirent.name}`;
			if (dirent.isDirectory()) {
				seen.set(rel, null);
				await walk(join(dir, dirent.name), rel);
			} else seen.set(rel, (await readFile(join(dir, dirent.name))).toString("base64"));
		}
	}
	await walk(root, "");
	return seen;
}

const FROM = "plans/mod";
const TO = "plans/moved";

/** A project with an approved module holding a proposed child, a spec above the destination and a session record naming the module. */
async function buildProject(): Promise<void> {
	await put("plans/.aide", "---\napproval: approved\nalignment: aligned\nscope: plans\n---\n");
	await put(
		"plans/mod/.aide",
		"---\napproval: approved\nalignment: aligned\nscope: plans/mod\nintent: x\n---\n\nbody\n",
	);
	await put("plans/mod/child/.aide", "---\napproval: proposed\nalignment: aligned\nscope: plans/mod/child/**\n---\n");
	await put(".aide/session.aide", `Working on ${FROM} today.\n`);
}

async function previewCode(): Promise<string> {
	const preview = await move(root, { from: FROM, to: TO });
	if (preview.kind !== "preview") throw new Error(`no preview: ${JSON.stringify(preview)}`);
	return preview.plan.code;
}

describe("move: preview and confirm", () => {
	it("a preview changes nothing and names the plan", async () => {
		await buildProject();
		const before = await snapshot();
		const result = await move(root, { from: FROM, to: TO });
		expect(result.kind).toBe("preview");
		expect(await snapshot()).toEqual(before);
		expect(record).not.toHaveBeenCalled();
	});

	it("a confirm with the preview's code moves the folder", async () => {
		await buildProject();
		const code = await previewCode();
		const result = await move(root, { from: FROM, to: TO, confirm: code });
		expect(result.kind).toBe("moved");
		await expect(stat(join(root, FROM))).rejects.toThrow();
		expect((await stat(join(root, TO, "child", ".aide"))).isFile()).toBe(true);
	});

	it("reads back, through scan, every moved spec proposed and unreviewed with no scope under the old path", async () => {
		await buildProject();
		await move(root, { from: FROM, to: TO, confirm: await previewCode() });

		const scanned = await scan(root, TO);
		const specs = scanned.files.filter((file) => file.path.endsWith(".aide"));
		expect(specs).toHaveLength(2);
		for (const spec of specs) {
			expect(spec.approval).toBe("proposed");
			expect(spec.alignment).toBe("unreviewed");
		}
		for (const rel of [".aide", "child/.aide"]) {
			const content = await readFile(join(root, TO, rel), "utf8");
			const scope = content.match(/^scope:\s*"?([^"\n]+?)"?\s*$/m)?.[1];
			expect(scope).toBeDefined();
			expect(scope).not.toMatch(/plans\/mod(\/|$)/);
			expect(scope!.startsWith(TO)).toBe(true);
		}
	});

	it.each([
		["a made-up code", async () => "0".repeat(64)],
		[
			"a code for another destination",
			async () => {
				const other = await move(root, { from: FROM, to: "plans/elsewhere" });
				if (other.kind !== "preview") throw new Error("no preview");
				return other.plan.code;
			},
		],
		[
			"a code from before a change inside the folder",
			async () => {
				const code = await previewCode();
				await put("plans/mod/child/.aide", "---\napproval: proposed\nalignment: aligned\nscope: changed\n---\n");
				return code;
			},
		],
	])("refuses %s with nothing changed", async (_label, makeCode) => {
		await buildProject();
		const confirm = await makeCode();
		const before = await snapshot();
		const result = await move(root, { from: FROM, to: TO, confirm });
		expect(result).toEqual({ kind: "refused", from: FROM, to: TO, refusal: { kind: "stale-confirm" } });
		expect(await snapshot()).toEqual(before);
		expect(record).not.toHaveBeenCalled();
	});

	it("cannot act without a preview: no code is known before one is made, and a guessed code refuses", async () => {
		await buildProject();
		const before = await snapshot();
		const result = await move(root, { from: FROM, to: TO, confirm: "abc" });
		expect(result.kind).toBe("refused");
		expect(await snapshot()).toEqual(before);
	});

	it("a second confirm refuses because the source is missing", async () => {
		await buildProject();
		const code = await previewCode();
		await move(root, { from: FROM, to: TO, confirm: code });
		const again = await move(root, { from: FROM, to: TO, confirm: code });
		expect(again).toEqual({ kind: "refused", from: FROM, to: TO, refusal: { kind: "source", folder: "missing" } });
	});

	it("passes a preparation refusal through with the caller's words", async () => {
		await buildProject();
		const result = await move(root, { from: FROM, to: "../outside" });
		expect(result).toEqual({ kind: "refused", from: FROM, to: "../outside", refusal: { kind: "destination-outside" } });
	});
});

describe("move: the observer record", () => {
	it("records once after a move with the root and the two paths", async () => {
		await buildProject();
		await move(root, { from: FROM, to: TO, confirm: await previewCode() });
		expect(record).toHaveBeenCalledTimes(1);
		expect(record).toHaveBeenCalledWith({ projectRoot: root, from: FROM, to: TO });
	});

	it.each([
		["not-started", { logged: "not-started", delivered: false }],
		["invalid", { logged: "invalid", delivered: false }],
		["write-failed", { logged: "write-failed", delivered: false }],
	] as const)("leaves the result moved when the recorder answers %s", async (_label, outcome) => {
		await buildProject();
		record.mockResolvedValueOnce(outcome);
		const result = await move(root, { from: FROM, to: TO, confirm: await previewCode() });
		expect(result.kind).toBe("moved");
	});

	it.each([
		["rejects", () => record.mockRejectedValueOnce(new Error("observer down"))],
		[
			"throws synchronously",
			() =>
				record.mockImplementationOnce(() => {
					throw new Error("observer crashed");
				}),
		],
		["resolves not-started", () => record.mockResolvedValueOnce({ logged: "not-started", delivered: false })],
		["resolves invalid", () => record.mockResolvedValueOnce({ logged: "invalid", delivered: false })],
		["resolves write-failed", () => record.mockResolvedValueOnce({ logged: "write-failed", delivered: false })],
	] as const)("a recorder that %s leaves the folder moved and the report not an error", async (_label, arrange) => {
		await buildProject();
		const code = await previewCode();
		arrange();
		const result = await move(root, { from: FROM, to: TO, confirm: code });
		expect(result.kind).toBe("moved");
		expect(formatResult(result).isError).toBe(false);
		await expect(stat(join(root, TO))).resolves.toBeDefined();
		await expect(stat(join(root, FROM))).rejects.toThrow();
	});

	it("never records on a preview, a refusal or a failed move", async () => {
		await buildProject();
		await move(root, { from: FROM, to: TO });
		await move(root, { from: FROM, to: TO, confirm: "0".repeat(64) });
		await move(root, { from: "plans/missing", to: TO });
		expect(record).not.toHaveBeenCalled();
	});
});

describe("move: a failed move", () => {
	it("returns failed with the caller's words and records nothing", async () => {
		await buildProject();
		const code = await previewCode();
		carry.mockResolvedValueOnce({ kind: "failed", error: "disk gone", leftovers: [] });
		const result = await move(root, { from: FROM, to: TO, confirm: code });
		expect(result).toEqual({ kind: "failed", from: FROM, to: TO, error: "disk gone", leftovers: [] });
		expect(record).not.toHaveBeenCalled();
	});
});

describe("move: a Windows device name as the destination", () => {
	it.each(["src/CON", "plans/nul", "plans/Aux.txt", "plans/com1", "plans/LPT3"])(
		"refuses a confirmed call to %s with any code and changes nothing",
		async (to) => {
			await buildProject();
			const before = await snapshot();
			for (const confirm of ["0".repeat(64), await previewCode()]) {
				const result = await move(root, { from: FROM, to, confirm });
				expect(result).toEqual({ kind: "refused", from: FROM, to, refusal: { kind: "destination-name" } });
				expect(formatResult(result).isError).toBe(true);
				expect(await snapshot()).toEqual(before);
			}
			expect(record).not.toHaveBeenCalled();
		},
	);
});

describe("move: paths that cannot be named or looked up", () => {
	/** Previews, confirms with the preview's code and with a made-up one, and expects the same refusal each time, with the tree and the record untouched. */
	async function expectRefused({ from, to, refusal }: { from: string; to: string; refusal: object }): Promise<void> {
		const code = await previewCode();
		const before = await snapshot();
		for (const confirm of [undefined, code, "0".repeat(64)]) {
			const result = await move(root, { from, to, confirm });
			expect(result).toEqual({ kind: "refused", from, to, refusal });
			expect(formatResult(result).isError).toBe(true);
			expect(await snapshot()).toEqual(before);
		}
		expect(record).not.toHaveBeenCalled();
	}

	it.each([
		["a NUL inside the project", "plans/a\u0000b"],
		["a NUL in a path that leaves the project", "../elsewhere/x\u0000"],
		["a NUL as the whole name", "\u0000"],
		["one 300-character segment", `plans/${"a".repeat(300)}`],
		["one 40000-character segment", "a".repeat(40_000)],
	])("refuses %s as destination-name", async (_label, to) => {
		await buildProject();
		await expectRefused({ from: FROM, to, refusal: { kind: "destination-name" } });
	});

	it("answers a 40000-character path of short segments without throwing, and changes nothing", async () => {
		await buildProject();
		const to = "a/".repeat(20_000);
		const before = await snapshot();
		for (const confirm of [undefined, "0".repeat(64)]) {
			const result = await move(root, { from: FROM, to, confirm });
			expect(result.kind).toBe("refused");
			expect(formatResult(result).isError).toBe(true);
			expect(await snapshot()).toEqual(before);
		}
		expect(record).not.toHaveBeenCalled();
	});

	it.each([
		["realpath", `plans/${EIO_MARK}`],
		["lstat", `plans/${EIO_MARK}/x`],
		["stat", `plans/${EIO_MARK}`],
	] as const)("refuses a destination whose %s fails with EIO as destination-unreadable", async (fn, to) => {
		await buildProject();
		if (fn === "stat") await mkdir(join(root, "plans", EIO_MARK));
		eio.fn = fn;
		await expectRefused({ from: FROM, to, refusal: { kind: "destination-unreadable" } });
	});

	it("refuses a source with a NUL as unreadable", async () => {
		await buildProject();
		await expectRefused({ from: "plans/mod\u0000", to: TO, refusal: { kind: "source", folder: "unreadable" } });
	});

	it("refuses a source beneath a file as missing", async () => {
		await buildProject();
		await expectRefused({ from: "plans/mod/.aide/x", to: TO, refusal: { kind: "source", folder: "missing" } });
	});

	it.runIf(process.platform === "win32")("refuses a source naming a stream as unreadable", async () => {
		await buildProject();
		await expectRefused({ from: "plans/mod::$DATA", to: TO, refusal: { kind: "source", folder: "unreadable" } });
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

describe.runIf(process.platform === "win32")("move: another volume as from or to", () => {
	const OTHER = buildOtherVolumes();

	it.each(OTHER.map(({ label, path }) => [label, path]))(
		"refuses %s (%s) as the destination, preview and confirmed, in time and without a change",
		async (_label, to) => {
			await buildProject();
			const code = await previewCode();
			const before = await snapshot();
			for (const confirm of [undefined, code, "0".repeat(64)]) {
				const started = Date.now();
				const result = await move(root, { from: FROM, to, confirm });
				expect(Date.now() - started).toBeLessThan(500);
				expect(result).toEqual({ kind: "refused", from: FROM, to, refusal: { kind: "destination-outside" } });
				expect(formatResult(result).isError).toBe(true);
				expect(await snapshot()).toEqual(before);
			}
			expect(record).not.toHaveBeenCalled();
		},
	);

	it.each(OTHER.map(({ label, path }) => [label, path]))(
		"refuses %s (%s) as the source, preview and confirmed, in time and without a change",
		async (_label, from) => {
			await buildProject();
			const code = await previewCode();
			const before = await snapshot();
			for (const confirm of [undefined, code, "0".repeat(64)]) {
				const started = Date.now();
				const result = await move(root, { from, to: TO, confirm });
				expect(Date.now() - started).toBeLessThan(500);
				expect(result).toEqual({ kind: "refused", from, to: TO, refusal: { kind: "source", folder: "outside" } });
				expect(formatResult(result).isError).toBe(true);
				expect(await snapshot()).toEqual(before);
			}
			expect(record).not.toHaveBeenCalled();
		},
	);
});
