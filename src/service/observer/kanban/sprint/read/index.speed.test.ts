import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import readSprint from "@/service/observer/kanban/sprint/read/index.js";
import placeFolder from "@/service/observer/kanban/__fixtures__/placeFolder/index.js";

/**
 * Opt-in wall-clock check of the sprint read on a large archive. Skipped unless `AIDE_MEASURE_KANBAN=1`,
 * because wall time flakes on a loaded machine or in CI.
 * The board holds 1 000 archived notes, a 20-task board and 50 sprint notes, and no `roadmap.md`.
 *
 * The same read runs three times and all three times are printed. The first is the cold one: it is
 * printed, not asserted. The fastest of the three is asserted under the budget: noise from other
 * work only ever adds time, so the fastest is closest to the reader's own cost.
 *
 * Run with nothing else running:
 * `AIDE_MEASURE_KANBAN=1 npx vitest run --no-file-parallelism src/service/observer/kanban/sprint/read/index.speed.test.ts`
 */

const BUDGET_MS = 500;
const RUNS = 3;
const TIMEOUT_MS = 60_000;
const ARCHIVED = 1_000;
const ACTIVE = 20;
const SPRINTS = 50;
const TAG = "speed";

const measure = process.env.AIDE_MEASURE_KANBAN === "1";

let root: string;
let kanban: string;
let project: string;

/** Writes one task note with the frontmatter and a short body a real task carries. */
async function writeTask({ folder, name, sprint }: { folder: string; name: string; sprint: string }): Promise<void> {
	const body = "## Context\n\nWhy this exists.\n\n## Plan\n\n- step one\n- step two\n".repeat(20);
	await writeFile(
		join(kanban, TAG, placeFolder(folder), `${name}.md`),
		`---\npriority: p2\nsprint: ${sprint}\nepic: auth\ntags: [a, b]\nupdated: 2026-11-01\n---\n# ${name}\n\n${body}`,
	);
}

/** The day of a month for sprint number `index`, two digits. */
function day(index: number): string {
	return String((index % 28) + 1).padStart(2, "0");
}

describe.skipIf(!measure)("readSprint speed", () => {
	beforeAll(async () => {
		root = await mkdtemp(join(tmpdir(), "kanban-sprint-speed-"));
		kanban = join(root, "kanban");
		project = join(root, "project");
		for (const folder of ["sprints", "epics", "archive", "todo"]) await mkdir(join(kanban, TAG, placeFolder(folder)), { recursive: true });
		await mkdir(join(project, ".aide"), { recursive: true });
		await writeFile(join(kanban, TAG, "epics", "auth.md"), "---\ntitle: Auth\nstatus: open\n---\n");

		await Promise.all([
			...Array.from({ length: SPRINTS }, (_, index) =>
				writeFile(
					join(kanban, TAG, "sprints", `s${index}.md`),
					`---\nstart: 2026-01-${day(index)}\nend: 2026-02-${day(index)}\nstatus: ${index === 0 ? "active" : "closed"}\n---\n`,
				),
			),
			...Array.from({ length: ARCHIVED }, (_, index) => writeTask({ folder: "archive", name: `old-${index}`, sprint: `s${index % SPRINTS}` })),
			...Array.from({ length: ACTIVE }, (_, index) => writeTask({ folder: "todo", name: `now-${index}`, sprint: "s0" })),
		]);
	}, TIMEOUT_MS);

	afterAll(async () => {
		await rm(root, { recursive: true, force: true });
	}, TIMEOUT_MS);

	it(`reads one sprint of 1 000 archived notes, a 20-task board and 50 sprint notes in under ${BUDGET_MS} ms (fastest of ${RUNS})`, async () => {
		const times: number[] = [];
		for (let run = 0; run < RUNS; run++) {
			const start = process.hrtime.bigint();
			const sprint = await readSprint({ reported: { kanbanTag: TAG }, kanbanOverride: kanban, projectRoot: project, name: "s0" });
			times.push(Number(process.hrtime.bigint() - start) / 1e6);
			if (sprint.state !== "available") throw new Error("expected an available sprint");
			expect(sprint.groups[0].tasks).toHaveLength(ACTIVE + ARCHIVED / SPRINTS);
		}

		const [first, ...warm] = times;
		const fastest = Math.min(...times);
		const report = `sprint read: first (cold) ${first.toFixed(1)} ms, then ${warm.map((time) => time.toFixed(1)).join(" ms, ")} ms for ${ARCHIVED} archived + ${ACTIVE} active tasks, ${SPRINTS} sprints`;
		console.log(report);
		expect(fastest, `fastest of ${RUNS} over the ${BUDGET_MS} ms budget: ${report}`).toBeLessThan(BUDGET_MS);
	}, TIMEOUT_MS);
});
