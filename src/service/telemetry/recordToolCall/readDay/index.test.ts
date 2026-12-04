import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import readDay from "./index.js";

let home: string;
const ZEROS = { toolCalls: {}, agents: { "claude-code": 0, cursor: 0, other: 0 } };

function makeDayFile({ day, name, lines }: { day: string; name: string; lines: string[] }): void {
	const folder = path.join(home, "telemetry", "tally", day);
	fs.mkdirSync(folder, { recursive: true });
	fs.writeFileSync(path.join(folder, name), lines.join("\n") + "\n");
}

beforeEach(() => {
	home = fs.mkdtempSync(path.join(os.tmpdir(), "aide-read-day-"));
	vi.stubEnv("AIDEMD_HOME", home);
});

afterEach(() => {
	vi.unstubAllEnvs();
	fs.rmSync(home, { recursive: true, force: true });
});

describe("readDay", () => {
	it("sums the files of two processes", async () => {
		makeDayFile({ day: "2026-12-04", name: "a.jsonl", lines: ['{"tool":"aide_read"}', '{"tool":"aide_read"}', '{"agent":"cursor"}'] });
		makeDayFile({ day: "2026-12-04", name: "b.jsonl", lines: ['{"tool":"aide_read"}', '{"tool":"aide_info"}', '{"agent":"claude-code"}'] });

		expect(await readDay({ day: "2026-12-04" })).toEqual({
			toolCalls: { aide_read: 3, aide_info: 1 },
			agents: { "claude-code": 1, cursor: 1, other: 0 },
		});
	});

	it("skips a malformed line between two good ones without losing them", async () => {
		makeDayFile({ day: "2026-12-04", name: "a.jsonl", lines: ['{"tool":"aide_read"}', '{"tool":"aide_re', "[1]", "42", "null", '{"tool":"aide_read"}'] });

		expect((await readDay({ day: "2026-12-04" })).toolCalls).toEqual({ aide_read: 2 });
	});

	it.each([
		['{"tool":"aide_read","extra":1}'],
		['{"tool":"aide_read","agent":"cursor"}'],
		['{"tool":7}'],
		['{"agent":"vscode"}'],
		["{}"],
	])("skips the line %s", async (line) => {
		makeDayFile({ day: "2026-12-04", name: "a.jsonl", lines: [line] });

		expect(await readDay({ day: "2026-12-04" })).toEqual(ZEROS);
	});

	it("reads a tool name written as __proto__ as an ordinary key", async () => {
		makeDayFile({ day: "2026-12-04", name: "a.jsonl", lines: ['{"tool":"__proto__"}'] });

		const { toolCalls } = await readDay({ day: "2026-12-04" });

		expect(Object.keys(toolCalls)).toEqual(["__proto__"]);
	});

	it("ignores files that are not .jsonl", async () => {
		makeDayFile({ day: "2026-12-04", name: "notes.txt", lines: ['{"tool":"aide_read"}'] });

		expect(await readDay({ day: "2026-12-04" })).toEqual(ZEROS);
	});

	it("returns zeros with all three agent keys for an empty day folder", async () => {
		fs.mkdirSync(path.join(home, "telemetry", "tally", "2026-12-04"), { recursive: true });

		expect(await readDay({ day: "2026-12-04" })).toEqual(ZEROS);
	});

	it("returns zeros for a day folder that does not exist", async () => {
		expect(await readDay({ day: "2026-12-04" })).toEqual(ZEROS);
	});

	it("skips a file that cannot be read and still reads the others", async () => {
		makeDayFile({ day: "2026-12-04", name: "a.jsonl", lines: ['{"tool":"aide_read"}'] });
		makeDayFile({ day: "2026-12-04", name: "b.jsonl", lines: ['{"tool":"aide_info"}'] });
		const readFile = fs.promises.readFile.bind(fs.promises);
		vi.spyOn(fs.promises, "readFile").mockImplementation(((file: string, ...rest: unknown[]) =>
			file.endsWith("a.jsonl")
				? Promise.reject(Object.assign(new Error("busy"), { code: "EBUSY" }))
				: (readFile as (...args: unknown[]) => Promise<string>)(file, ...rest)) as typeof fs.promises.readFile);

		expect((await readDay({ day: "2026-12-04" })).toolCalls).toEqual({ aide_info: 1 });
	});

	it("reads nothing outside the tally folder for a non-date day", async () => {
		fs.mkdirSync(path.join(home, "telemetry", "tally"), { recursive: true });
		fs.writeFileSync(path.join(home, "telemetry", "outside.jsonl"), '{"tool":"aide_read"}\n');
		const readdir = vi.spyOn(fs.promises, "readdir");

		expect(await readDay({ day: "../x" })).toEqual(ZEROS);
		expect(readdir).not.toHaveBeenCalled();
	});

	it("never writes", async () => {
		makeDayFile({ day: "2026-12-04", name: "a.jsonl", lines: ['{"tool":"aide_read"}'] });
		const appendFile = vi.spyOn(fs.promises, "appendFile");
		const writeFile = vi.spyOn(fs.promises, "writeFile");

		await readDay({ day: "2026-12-04" });

		expect(appendFile).not.toHaveBeenCalled();
		expect(writeFile).not.toHaveBeenCalled();
	});
});
