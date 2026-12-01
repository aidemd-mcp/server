import { useEffect, useState } from "react";
import { expect } from "vitest";
import LANDING_LIMIT from "@/observer/page/__fixtures__/LANDING_LIMIT/index.js";

/**
 * A marker that tells a hook test when the updates it made have landed, so an "unchanged" assertion
 * runs after them and not before. React runs each re-render as a Scheduler task, and the Scheduler
 * ends its turn after 5 ms of work, so no fixed number of event-loop turns is enough on a slow machine.
 *
 * The probe component calls `useFence` after the hook under test. `settle` lets pending promise
 * callbacks run, queues a marker update behind every update queued so far, and waits until the marker's
 * own effect has run: by then those updates have rendered and the hook's effects for them have run.
 * An answer that only arrives from a read started in those effects is not covered: poll for its value.
 * Fails when the marker does not land within `LANDING_LIMIT`. Moves no fake clock.
 */
export default function makeFence() {
	let asked = 0;
	let landed = 0;
	let mark: (marker: number) => void = () => {};
	return {
		useFence(): void {
			const [marker, setMarker] = useState(0);
			mark = setMarker;
			useEffect(() => {
				landed = marker;
			}, [marker]);
		},
		async settle(): Promise<void> {
			await new Promise((resolve) => setImmediate(resolve));
			asked += 1;
			mark(asked);
			await expect.poll(() => landed, { ...LANDING_LIMIT, message: "the marker update did not land" }).toBe(asked);
		},
	};
}
