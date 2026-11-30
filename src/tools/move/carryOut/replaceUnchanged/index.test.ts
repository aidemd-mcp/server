import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { mkdtemp, writeFile, readFile, realpath, rm } from "node:fs/promises";
import { join } from "node:path";
import { tmpdir } from "node:os";

vi.mock("node:fs/promises", async (importOriginal) => {
	const actual = await importOriginal<typeof import("node:fs/promises")>();
	return { ...actual, rename: vi.fn(actual.rename) };
});

import * as fsp from "node:fs/promises";
import replaceUnchanged from "./index.js";

const realFs = await vi.importActual<typeof import("node:fs/promises")>("node:fs/promises");
const renameMock = vi.mocked(fsp.rename);

const ORIGINAL = Buffer.from("original");
const NEXT = Buffer.from("next");

let dir: string;
let fileAbs: string;
let targetAbs: string;

beforeEach(async () => {
	renameMock.mockReset();
	renameMock.mockImplementation(realFs.rename);
	dir = await realpath(await mkdtemp(join(tmpdir(), "aide-move-replace-")));
	fileAbs = join(dir, "staged");
	targetAbs = join(dir, "target");
	await writeFile(fileAbs, NEXT);
});

afterEach(async () => {
	await rm(dir, { recursive: true, force: true });
});

describe("replaceUnchanged", () => {
	it("renames the file over a target that holds exactly the expected bytes", async () => {
		await writeFile(targetAbs, ORIGINAL);

		const result = await replaceUnchanged({ fileAbs, targetAbs, expected: ORIGINAL });

		expect(result).toEqual({ kind: "replaced" });
		expect(await readFile(targetAbs)).toEqual(NEXT);
		await expect(readFile(fileAbs)).rejects.toThrow();
	});

	it("answers differs with what it found and writes nothing when the target holds other bytes", async () => {
		await writeFile(targetAbs, "user's edit");

		const result = await replaceUnchanged({ fileAbs, targetAbs, expected: ORIGINAL });

		expect(result).toEqual({ kind: "differs", found: Buffer.from("user's edit") });
		expect(await readFile(targetAbs, "utf8")).toBe("user's edit");
		expect(await readFile(fileAbs)).toEqual(NEXT);
		expect(renameMock).not.toHaveBeenCalled();
	});

	it("answers differs with null when the target is absent", async () => {
		const result = await replaceUnchanged({ fileAbs, targetAbs, expected: ORIGINAL });

		expect(result).toEqual({ kind: "differs", found: null });
		expect(renameMock).not.toHaveBeenCalled();
	});

	it("compares again on a retry: an edit landing between a locked try and the next is kept", async () => {
		await writeFile(targetAbs, ORIGINAL);
		let tries = 0;
		renameMock.mockImplementation(async (from, to) => {
			if (++tries === 1) {
				await realFs.writeFile(targetAbs, "user's edit");
				throw Object.assign(new Error("EBUSY: simulated"), { code: "EBUSY" });
			}
			return realFs.rename(from, to);
		});

		const result = await replaceUnchanged({ fileAbs, targetAbs, expected: ORIGINAL });

		expect(result).toEqual({ kind: "differs", found: Buffer.from("user's edit") });
		expect(await readFile(targetAbs, "utf8")).toBe("user's edit");
		expect(tries).toBe(1);
	});

	it("throws any other error", async () => {
		await writeFile(targetAbs, ORIGINAL);
		renameMock.mockRejectedValue(Object.assign(new Error("EXDEV: simulated"), { code: "EXDEV" }));

		await expect(replaceUnchanged({ fileAbs, targetAbs, expected: ORIGINAL })).rejects.toThrow("EXDEV");
		expect(await readFile(targetAbs)).toEqual(ORIGINAL);
	});
});
