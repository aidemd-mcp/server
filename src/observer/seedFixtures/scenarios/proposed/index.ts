import type { FixtureEvent, FixtureScenario } from "@/observer/seedFixtures/types/index.js";
import renderIntent from "@/observer/seedFixtures/scenarios/shared/modules/renderIntent/index.js";
import STRUCTURE from "./structure/index.js";

/** The pipeline the session runs: the restructuring it was asked for, as the orchestrator names it. */
const PIPELINE = "billing-structure";

/** The module the structure phase works on: the new branch it proposed. */
const MODULE = "src/billing";

/** How long the structure approval has been waiting, in minutes. */
const WAITING_FOR_MIN = 2;

const GATE_APPROVE = "Approve the proposed src/billing structure.";

/** The session's history: structure proposed, one folder moved into place, then the gate on the new branch's spec. */
const EVENTS: FixtureEvent[] = [
	{ offsetMin: 20, kind: "session_started" },
	{ offsetMin: 19.9, kind: "prompt", text: "Add billing to the studio app: invoices, refunds and a ledger" },
	{ offsetMin: 19.5, kind: "pipeline_started", pipeline: PIPELINE, phase: "structure" },
	{ offsetMin: 19.4, kind: "phase_started", pipeline: PIPELINE, phase: "structure", agent: "aide-architect", module: MODULE },
	{ offsetMin: 3, kind: "phase_finished", pipeline: PIPELINE, phase: "structure", agent: "aide-architect", module: MODULE },
	{ offsetMin: 2.5, kind: "folder_moved", from: "src/refunds", to: "src/billing/refunds" },
	{ offsetMin: WAITING_FOR_MIN, kind: "gate_waiting", pipeline: PIPELINE, gate: GATE_APPROVE, file: `${MODULE}/.aide` },
];

/**
 * `s-proposed`: an installed project whose structure phase has proposed a `src/billing` branch of specs and moved
 * `src/refunds` into it; live, waiting on the user to approve `src/billing/.aide`. One spec carries an invalid
 * approval value. No board.
 */
export default function proposed(): FixtureScenario {
	const files = Object.fromEntries(
		STRUCTURE.map((module) => [module.path === "" ? ".aide/intent.aide" : `${module.path}/.aide`, renderIntent({ module })]),
	);

	return {
		id: "proposed",
		label: "s-proposed",
		project: {
			folderName: "billing-suite",
			installed: true,
			files,
			board: null,
			reportRoot: true,
			sessions: [{ pid: "live", presence: { state: "waiting", minutesAgo: WAITING_FOR_MIN }, events: EVENTS }],
		},
	};
}
