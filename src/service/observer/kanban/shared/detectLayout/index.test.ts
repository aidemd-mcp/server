import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import detectLayout from "@/service/observer/kanban/shared/detectLayout/index.js";

let board: string;

beforeEach(async () => {
	board = await mkdtemp(join(tmpdir(), "kanban-layout-"));
});

afterEach(async () => {
	await rm(board, { recursive: true, force: true });
});

describe("detectLayout", () => {
	it("is sprint when the board has a sprints folder", async () => {
		await mkdir(join(board, "sprints"));

		expect(await detectLayout({ boardFolder: board })).toBe("sprint");
	});

	it("is legacy when the board has no sprints folder", async () => {
		await mkdir(join(board, "todo"));

		expect(await detectLayout({ boardFolder: board })).toBe("legacy");
	});

	it("is legacy when sprints is a file, not a folder", async () => {
		await writeFile(join(board, "sprints"), "x");

		expect(await detectLayout({ boardFolder: board })).toBe("legacy");
	});

	it("is legacy, without throwing, when the board folder does not exist", async () => {
		expect(await detectLayout({ boardFolder: join(board, "missing") })).toBe("legacy");
	});
});
