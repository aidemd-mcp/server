import { describe, expect, it } from "vitest";
import mapBounded from "@/service/observer/kanban/shared/mapBounded/index.js";

/** Resolves after `ms` milliseconds. */
function wait(ms: number): Promise<void> {
	return new Promise((resolve) => setTimeout(resolve, ms));
}

describe("mapBounded", () => {
	it("keeps the item order when calls finish out of order", async () => {
		const results = await mapBounded({
			items: [30, 1, 15, 2],
			limit: 4,
			map: async (ms) => {
				await wait(ms);
				return ms;
			},
		});
		expect(results).toEqual([30, 1, 15, 2]);
	});

	it("never has more than `limit` calls in flight", async () => {
		let inFlight = 0;
		let peak = 0;
		const results = await mapBounded({
			items: Array.from({ length: 20 }, (_, index) => index),
			limit: 3,
			map: async (item) => {
				inFlight++;
				peak = Math.max(peak, inFlight);
				await wait(2);
				inFlight--;
				return item * 2;
			},
		});
		expect(peak).toBe(3);
		expect(results).toEqual(Array.from({ length: 20 }, (_, index) => index * 2));
	});

	it("handles fewer items than the limit", async () => {
		let inFlight = 0;
		let peak = 0;
		const results = await mapBounded({
			items: ["a", "b"],
			limit: 32,
			map: async (item) => {
				inFlight++;
				peak = Math.max(peak, inFlight);
				await wait(2);
				inFlight--;
				return item.toUpperCase();
			},
		});
		expect(peak).toBe(2);
		expect(results).toEqual(["A", "B"]);
	});

	it("gives [] for no items without calling map", async () => {
		let calls = 0;
		const results = await mapBounded({
			items: [],
			limit: 4,
			map: async () => {
				calls++;
				return 1;
			},
		});
		expect(results).toEqual([]);
		expect(calls).toBe(0);
	});

	it("rejects the whole call when map rejects", async () => {
		await expect(
			mapBounded({
				items: [1, 2, 3],
				limit: 2,
				map: async (item) => {
					if (item === 2) throw new Error("boom");
					return item;
				},
			}),
		).rejects.toThrow("boom");
	});
});
