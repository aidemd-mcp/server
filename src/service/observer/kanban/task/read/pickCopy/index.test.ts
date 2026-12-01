import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import pickCopy from "./index.js";
import type { TaskFolderId } from "@/service/observer/kanban/types/index.js";

const GOOD = "---\npriority: p1\n---\n# Good\n";
const OTHER_GOOD = "---\npriority: p0\n---\n# Other\n";
const BROKEN = "---\npriority: [p1\n---\n# Broken\n";
const ALSO_BROKEN = "---\n[\n---\n# Also broken\n";

let root: string;

/** Writes a note into a folder of the temp root and returns a copy record for it. */
async function makeCopy({
	column,
	content,
	inside = true,
}: {
	column: TaskFolderId;
	content: string;
	inside?: boolean;
}): Promise<{ column: TaskFolderId; path: string; inside: boolean }> {
	await mkdir(join(root, column), { recursive: true });
	const path = join(root, column, "s.md");
	await writeFile(path, content);
	return { column, path, inside };
}

beforeEach(async () => {
	root = await mkdtemp(join(tmpdir(), "pick-copy-"));
});

afterEach(async () => {
	await rm(root, { recursive: true, force: true });
});

describe("pickCopy", () => {
	it("opens a single copy", async () => {
		const copy = await makeCopy({ column: "todo", content: GOOD });
		const result = await pickCopy({ slug: "s", copies: [copy], sessionKanban: "" });
		expect(result).toMatchObject({ state: "found", column: "todo", markdown: GOOD });
		expect(result.state === "found" && result.task.state).toBe("readable");
	});

	it("opens the readable backlog copy when the todo copy is broken", async () => {
		const todo = await makeCopy({ column: "todo", content: BROKEN });
		const backlog = await makeCopy({ column: "backlog", content: GOOD });
		const result = await pickCopy({ slug: "s", copies: [todo, backlog], sessionKanban: "" });
		expect(result).toMatchObject({ state: "found", column: "backlog", markdown: GOOD });
	});

	it("opens the first folder's copy when two are readable", async () => {
		const todo = await makeCopy({ column: "todo", content: GOOD });
		const done = await makeCopy({ column: "done", content: OTHER_GOOD });
		const result = await pickCopy({ slug: "s", copies: [todo, done], sessionKanban: "" });
		expect(result).toMatchObject({ state: "found", column: "todo", markdown: GOOD });
	});

	it("opens the first copy when two are broken, as an unreadable task", async () => {
		const todo = await makeCopy({ column: "todo", content: BROKEN });
		const done = await makeCopy({ column: "done", content: ALSO_BROKEN });
		const result = await pickCopy({ slug: "s", copies: [todo, done], sessionKanban: "" });
		expect(result).toMatchObject({ state: "found", column: "todo", markdown: BROKEN });
		expect(result.state === "found" && result.task.state).toBe("unreadable");
	});

	it("skips a first copy outside the board for a readable second one", async () => {
		const outside = await makeCopy({ column: "todo", content: GOOD, inside: false });
		const second = await makeCopy({ column: "archive", content: GOOD });
		const result = await pickCopy({ slug: "s", copies: [outside, second], sessionKanban: "" });
		expect(result).toMatchObject({ state: "found", column: "archive" });
	});

	it("refuses a lone copy outside the board", async () => {
		const outside = await makeCopy({ column: "todo", content: GOOD, inside: false });
		expect(await pickCopy({ slug: "s", copies: [outside], sessionKanban: "" })).toEqual({
			state: "refused",
			detail: "note resolves outside the board",
		});
	});

	it("refuses a lone copy that cannot be read, with the reason", async () => {
		const copy = { column: "todo" as const, path: join(root, "todo", "gone.md"), inside: true };
		const result = await pickCopy({ slug: "s", copies: [copy], sessionKanban: "" });
		expect(result).toEqual({ state: "refused", detail: "cannot be read: ENOENT" });
	});

	it("marks the task when the session record names it", async () => {
		const copy = await makeCopy({ column: "todo", content: GOOD });
		const result = await pickCopy({ slug: "s", copies: [copy], sessionKanban: "- `s` (Todo)\n" });
		expect(result.state === "found" && result.task.inSession).toBe(true);
	});
});
