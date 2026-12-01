import { describe, it, expect } from "vitest";
import { join } from "node:path";
import resolveTaskFolder from "@/service/observer/kanban/shared/resolveTaskFolder/index.js";
import TASK_FOLDERS from "@/service/observer/kanban/shared/taskFolders/index.js";
import type { TaskFolderId } from "@/service/observer/kanban/types/index.js";

const PROJECT = join("kanban", "aidemd-mcp");

const EXPECTED: Record<TaskFolderId, string> = {
	todo: join("kanban", "aidemd-mcp", "board", "todo"),
	"in-progress": join("kanban", "aidemd-mcp", "board", "in-progress"),
	"in-review": join("kanban", "aidemd-mcp", "board", "in-review"),
	done: join("kanban", "aidemd-mcp", "board", "done"),
	backlog: join("kanban", "aidemd-mcp", "backlog"),
	archive: join("kanban", "aidemd-mcp", "archive"),
};

describe("resolveTaskFolder", () => {
	it.each(TASK_FOLDERS.map((folder) => [folder, EXPECTED[folder]] as const))("places %s at %s", (folder, expected) => {
		expect(resolveTaskFolder({ boardFolder: PROJECT, folder })).toBe(expected);
	});

	it("covers every task folder with one row", () => {
		expect(Object.keys(EXPECTED).sort()).toEqual([...TASK_FOLDERS].sort());
	});

	it("keeps the board segment when the project folder is itself named board", () => {
		expect(resolveTaskFolder({ boardFolder: join("kanban", "board"), folder: "todo" })).toBe(
			join("kanban", "board", "board", "todo"),
		);
	});
});
