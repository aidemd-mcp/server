import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import readRoadmap from "@/service/observer/kanban/roadmap/read/index.js";

/**
 * Opt-in wall-clock check of the roadmap read on a large archive. Skipped unless `AIDE_MEASURE_KANBAN=1`,
 * because wall time flakes on a loaded machine or in CI.
 * The board holds 1 000 archived notes and a 20-task active board, and `roadmap.md` lists 20 of the
 * tasks under `auth`.
 *
 * The same read runs three times and all three times are printed. The first is the cold one: it is
 * printed, not asserted (hold it under the budget by hand, on an idle machine). The fastest of the
 * three is asserted under the budget: noise from other work only ever adds time, so the fastest is
 * closest to the reader's own cost.
 *
 * Run both speed tests, with nothing else running:
 * `AIDE_MEASURE_KANBAN=1 npx vitest run --no-file-parallelism src/service/observer/kanban/epics/read/index.speed.test.ts src/service/observer/kanban/roadmap/read/index.speed.test.ts`
 */

const BUDGET_MS = 500;
const RUNS = 3;
const TIMEOUT_MS = 60_000;
const ARCHIVED = 1_000;
const ACTIVE = 20;
const LISTED = 20;
const TAG = "speed";

const measure = process.env.AIDE_MEASURE_KANBAN === "1";

let root: string;
let kanban: string;
let project: string;

/** Writes one task note with the frontmatter and a short body a real task carries. */
async function writeTask({ folder, name, epic }: { folder: string; name: string; epic: string }): Promise<void> {
	const body = "## Context\n\nWhy this exists.\n\n## Plan\n\n- step one\n- step two\n".repeat(20);
	await writeFile(
		join(kanban, TAG, folder, `${name}.md`),
		`---\npriority: p2\nsprint: s1\nepic: ${epic}\ntags: [a, b]\nupdated: 2026-11-01\n---\n# ${name}\n\n${body}`,
	);
}

describe.skipIf(!measure)("readRoadmap speed", () => {
	beforeAll(async () => {
		root = await mkdtemp(join(tmpdir(), "kanban-roadmap-speed-"));
		kanban = join(root, "kanban");
		project = join(root, "project");
		for (const folder of ["sprints", "epics", "archive", "todo"]) await mkdir(join(kanban, TAG, folder), { recursive: true });
		await mkdir(join(project, ".aide"), { recursive: true });
		await writeFile(join(kanban, TAG, "epics", "auth.md"), "---\ntitle: Auth\nstatus: open\n---\n");

		const listed = Array.from({ length: LISTED }, (_, index) => `${index + 1}. [[now-${index}]]`).join("\n");
		await writeFile(join(kanban, TAG, "roadmap.md"), `## [[epics/auth]]\n\n${listed}\n\n## Unplanned\n`);

		await Promise.all([
			...Array.from({ length: ARCHIVED }, (_, index) => writeTask({ folder: "archive", name: `old-${index}`, epic: "auth" })),
			...Array.from({ length: ACTIVE }, (_, index) => writeTask({ folder: "todo", name: `now-${index}`, epic: "auth" })),
		]);
	}, TIMEOUT_MS);

	afterAll(async () => {
		await rm(root, { recursive: true, force: true });
	}, TIMEOUT_MS);

	it(`reads 1 000 archived notes and a 20-task board in under ${BUDGET_MS} ms (fastest of ${RUNS})`, async () => {
		const times: number[] = [];
		for (let run = 0; run < RUNS; run++) {
			const start = process.hrtime.bigint();
			const roadmap = await readRoadmap({ reported: { kanbanTag: TAG }, kanbanOverride: kanban, projectRoot: project });
			times.push(Number(process.hrtime.bigint() - start) / 1e6);
			if (roadmap.state !== "available") throw new Error("expected an available roadmap");
			expect(roadmap.sections).toHaveLength(1);
			expect(roadmap.sections[0].entries).toHaveLength(LISTED);
			expect(roadmap.sections[0].epic).toMatchObject({ slug: "auth", done: ARCHIVED, total: ARCHIVED + ACTIVE });
		}

		const [first, ...warm] = times;
		const fastest = Math.min(...times);
		const report = `roadmap read: first (cold) ${first.toFixed(1)} ms, then ${warm.map((time) => time.toFixed(1)).join(" ms, ")} ms for ${ARCHIVED} archived + ${ACTIVE} active tasks`;
		console.log(report);
		expect(fastest, `fastest of ${RUNS} over the ${BUDGET_MS} ms budget: ${report}`).toBeLessThan(BUDGET_MS);
	}, TIMEOUT_MS);
});
