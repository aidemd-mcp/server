import { inputSchema } from "@/service/observer/event/shared/schema/index.js";
import type { PhaseName } from "@/service/telemetry/types/index.js";

/**
 * The pipeline phases the payload counts: the `phase` enum of the
 * `phase_started` option of the event input schema, in enum order. The list is
 * the event schema's and is never restated here, so a phase added to the
 * pipeline is counted without a second list to keep in step (brief commitment
 * 27). Throws when the schema no longer has that option or enum, so drift
 * fails loudly instead of counting a made-up list.
 */
export default function listPhases(): readonly PhaseName[] {
	for (const option of inputSchema.options) {
		const shape = option.shape;
		if (shape.kind.value !== "phase_started") continue;
		if (!("phase" in shape)) {
			throw new Error("listPhases: the phase_started option of the event input schema has no phase field");
		}
		const phases = shape.phase.options;
		if (!Array.isArray(phases) || phases.length < 1) {
			throw new Error("listPhases: the phase field of the phase_started option is not a non-empty enum");
		}
		return phases;
	}
	throw new Error("listPhases: the event input schema has no phase_started option");
}
