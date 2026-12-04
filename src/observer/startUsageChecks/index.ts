import runUsagePass from "../runUsagePass/index.js";

/**
 * Starts the observer's usage checks: one pass now, then one every hour
 * (brief commitment 15). Single-flight: a tick that finds a pass still running
 * returns at once, so passes never overlap. The timer is `unref()`ed so it
 * never keeps the process alive, and a pass that rejects does not stop later
 * ticks. Nothing awaits a pass: the start, the views and the stream never wait
 * on telemetry. `stop()` ends further ticks; a pass already running finishes.
 */
export default function startUsageChecks({
	runPass = runUsagePass,
	intervalMs = 3_600_000,
}: {
	runPass?: () => Promise<void>;
	intervalMs?: number;
} = {}): { stop: () => void } {
	let running = false;

	const tick = async (): Promise<void> => {
		if (running) return;
		running = true;
		try {
			await runPass();
		} catch {
			// A failed pass waits for the next tick.
		} finally {
			running = false;
		}
	};

	void tick();
	const timer = setInterval(() => void tick(), intervalMs);
	timer.unref();

	return { stop: () => clearInterval(timer) };
}
