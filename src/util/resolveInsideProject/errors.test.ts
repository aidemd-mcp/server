import { describe, expect, it, vi } from "vitest";

vi.mock("node:fs/promises", async (importOriginal) => {
	const actual = await importOriginal<typeof import("node:fs/promises")>();
	return {
		...actual,
		realpath: vi.fn(async (path: string) => {
			if (String(path).includes("forbidden")) {
				throw Object.assign(new Error("denied"), { code: "EACCES" });
			}
			return actual.realpath(path);
		}),
	};
});

import resolveInsideProject from "./index.js";

describe("resolveInsideProject errors", () => {
	it("propagates a realpath error that is not ENOENT", async () => {
		await expect(resolveInsideProject({ root: process.cwd(), path: "forbidden" })).rejects.toMatchObject({
			code: "EACCES",
		});
	});
});
