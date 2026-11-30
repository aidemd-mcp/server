import listFields from "@/util/governedValue/listFields/index.js";
import type {
	CurrentValue,
	GovernedField,
	GovernedKind,
	WorkStatus,
} from "@/util/governedValue/types/index.js";

/** The moves a plan, todo list or brief may make out of each status; completed and abandoned lead nowhere. */
const WORK_MOVES: Record<WorkStatus, readonly WorkStatus[]> = {
	proposed: ["approved", "abandoned"],
	approved: ["completed", "proposed", "abandoned"],
	completed: [],
	abandoned: [],
};

/** The values reachable from one value of a field, in the field's value order; alignment and approval move freely to any other value, status follows the work lifecycle. */
function nextValues(field: GovernedField, values: readonly string[], from: string): string[] {
	if (field !== "status") return values.filter((value) => value !== from);
	const moves: readonly string[] = WORK_MOVES[from as WorkStatus] ?? [];
	return values.filter((value) => moves.includes(value));
}

/**
 * Decides whether a governed value may move to `to`. An intent spec's alignment
 * moves freely between its values, including back to `unreviewed`; its approval
 * moves either way between proposed and approved and is never final; plans, todo
 * lists and briefs share one lifecycle where completed and abandoned are final.
 * A file with no valid value starts from the field's starting value, so the
 * allowed values are that value plus its next values, which keeps a status-less
 * plan from jumping to completed. Refusals carry the allowed list and whether the
 * current value is final. The tool never chooses a value; this only enforces
 * legality.
 */
export default function checkTransition({
	kind,
	field,
	current,
	to,
}: {
	kind: GovernedKind;
	field: GovernedField;
	current: CurrentValue;
	to: string;
}): { ok: true } | { ok: false; final: boolean; allowed: string[] } {
	const entry = listFields({ kind }).find((candidate) => candidate.field === field);
	if (!entry) throw new Error(`aide_frontmatter: a ${kind} carries no ${field} field`);
	const { values, initial } = entry;
	const allowed =
		current.state === "set"
			? nextValues(field, values, current.value)
			: [initial, ...nextValues(field, values, initial)];
	if (allowed.includes(to)) return { ok: true };
	return { ok: false, final: current.state === "set" && allowed.length === 0, allowed };
}
