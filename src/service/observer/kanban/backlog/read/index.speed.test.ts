import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import readBacklog from "@/service/observer/kanban/backlog/read/index.js";
import placeFolder from "@/service/observer/kanban/__fixtures__/placeFolder/index.js";

/**
 * Opt-in wall-clock check of the backlog read on a large archive. Skipped unless `AIDE_MEASURE_KANBAN=1`,
 * because wall time flakes on a loaded machine or in CI.
 * The board holds 1 000 archived notes, 200 backlog notes, a 20-task board and 50 epic notes. The
 * archive is never opened: the read only looks up the slugs of the tasks it lists.
 *
 * The same read runs three times and all three times are printed. The first is the cold one: it is
 * printed, not asserted. The fastest of the three is asserted under the budget: noise from other
 * work only ever adds time, so the fastest is closest to the reader's own cost.
 *
 * Run with nothing else running:
 * `AIDE_MEASURE_KANBAN=1 npx vitest run --no-file-parallelism src/service/observer/kanban/backlog/read/index.speed.test.ts`
 */

const BUDGET_MS = 500;
const RUNS = 3;
const TIMEOUT_MS = 60_000;
const ARCHIVED = 1_000;
const BACKLOG = 200;
const ACTIVE = 20;
const EPICS = 50;
const TAG = "speed";

const measure = process.env.AIDE_MEASURE_KANBAN === "1";

let root: string;
let kanban: string;
let project: string;

/** Writes one task note with the frontmatter and a short body a real task carries. */
async function writeTask({ folder, name, epic }: { folder: string; name: string; epic: string }): Promise<void> {
	const body = "## Context\n\nWhy this exists.\n\n## Plan\n\n- step one\n- step two\n".repeat(20);
	await writeFile(
		join(kanban, TAG, placeFolder(folder), `${name}.md`),
		`---\npriority: p2\nsprint: s1\nepic: ${epic}\ntags: [a, b]\ncreated: 2026-10-01\nupdated: 2026-11-01\n---\n# ${name}\n\n${body}`,
	);
}

describe.skipIf(!measure)("readBacklog speed", () => {
	beforeAll(async () => {
		root = await mkdtemp(join(tmpdir(), "kanban-backlog-speed-"));
		kanban = join(root, "kanban");
		project = join(root, "project");
		for (const folder of ["sprints", "epics", "archive", "backlog", "todo"]) await mkdir(join(kanban, TAG, placeFolder(folder)), { recursive: true });
		await mkdir(join(project, ".aide"), { recursive: true });
		await writeFile(join(kanban, TAG, "sprints", "s1.md"), "---\nstatus: active\nstart: 2026-11-01\nend: 2026-11-30\n---\n");

		await Promise.all([
			...Array.from({ length: EPICS }, (_, index) =>
				writeFile(join(kanban, TAG, "epics", `epic-${index}.md`), `---\ntitle: Epic ${index}\nstatus: open\n---\n`),
			),
			...Array.from({ length: ARCHIVED }, (_, index) => writeTask({ folder: "archive", name: `old-${index}`, epic: `epic-${index % EPICS}` })),
			...Array.from({ length: BACKLOG }, (_, index) => writeTask({ folder: "backlog", name: `later-${index}`, epic: `epic-${index % EPICS}` })),
			...Array.from({ length: ACTIVE }, (_, index) => writeTask({ folder: "todo", name: `now-${index}`, epic: `epic-${index % EPICS}` })),
		]);
	}, TIMEOUT_MS);

	afterAll(async () => {
		await rm(root, { recursive: true, force: true });
	}, TIMEOUT_MS);

	it(`reads 1 000 archived notes, 200 backlog notes, a 20-task board and 50 epic notes in under ${BUDGET_MS} ms (fastest of ${RUNS})`, async () => {
		const times: number[] = [];
		for (let run = 0; run < RUNS; run++) {
			const start = process.hrtime.bigint();
			const backlog = await readBacklog({ reported: { kanbanTag: TAG }, kanbanOverride: kanban, projectRoot: project });
			times.push(Number(process.hrtime.bigint() - start) / 1e6);
			if (backlog.state !== "available") throw new Error("expected an available backlog");
			expect(backlog.groups).toMatchObject([{ sprint: { name: "s1" } }]);
			expect(backlog.groups[0].tasks).toHaveLength(BACKLOG + ACTIVE);
			expect(backlog.epicOptions).toHaveLength(EPICS);
		}

		const [first, ...warm] = times;
		const fastest = Math.min(...times);
		const report = `backlog read: first (cold) ${first.toFixed(1)} ms, then ${warm.map((time) => time.toFixed(1)).join(" ms, ")} ms for ${ARCHIVED} archived + ${BACKLOG} backlog + ${ACTIVE} active tasks and ${EPICS} epic notes`;
		console.log(report);
		expect(fastest, `fastest of ${RUNS} over the ${BUDGET_MS} ms budget: ${report}`).toBeLessThan(BUDGET_MS);
	}, TIMEOUT_MS);
});
