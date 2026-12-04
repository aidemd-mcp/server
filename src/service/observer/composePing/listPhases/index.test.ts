import { describe, it, expect, expectTypeOf, vi, afterEach } from "vitest";

const override = vi.hoisted(() => ({ value: undefined as unknown }));

vi.mock("@/service/observer/event/shared/schema/index.js", async (importOriginal) => {
	const actual = await importOriginal<typeof import("@/service/observer/event/shared/schema/index.js")>();
	return {
		...actual,
		get inputSchema() {
			return override.value ?? actual.inputSchema;
		},
	};
});

import { inputSchema } from "@/service/observer/event/shared/schema/index.js";
import type { PhaseName } from "@/service/telemetry/types/index.js";
import listPhases from "./index.js";

function makeOption(kind: string, shape: Record<string, unknown> = {}) {
	return { shape: { kind: { value: kind }, ...shape } };
}

afterEach(() => {
	override.value = undefined;
});

describe("listPhases", () => {
	it("returns the phase enum of the phase_started option in enum order", () => {
		expect(listPhases()).toEqual([
			"spec",
			"research",
			"synthesize",
			"structure",
			"plan",
			"build",
			"qa",
			"fix",
			"align",
			"refactor",
			"cleanup",
		]);
	});

	it("returns phases the input schema accepts on a phase_started input", () => {
		for (const phase of listPhases()) {
			const parsed = inputSchema.safeParse({
				kind: "phase_started",
				pipeline: "p",
				phase,
				agent: "a",
				module: "m",
			});
			expect(parsed.success).toBe(true);
		}
	});

	it("is typed as a readonly list of phase names", () => {
		expectTypeOf(listPhases()).toEqualTypeOf<readonly PhaseName[]>();
	});

	it("throws when the schema has no phase_started option", () => {
		override.value = { options: [makeOption("prompt")] };
		expect(() => listPhases()).toThrow("no phase_started option");
	});

	it("throws when the phase_started option has no phase field", () => {
		override.value = { options: [makeOption("phase_started")] };
		expect(() => listPhases()).toThrow("has no phase field");
	});

	it("throws when the phase field is not a non-empty enum", () => {
		override.value = { options: [makeOption("phase_started", { phase: { options: [] } })] };
		expect(() => listPhases()).toThrow("not a non-empty enum");
	});
});
