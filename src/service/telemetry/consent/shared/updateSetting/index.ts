import { randomBytes } from "node:crypto";
import { rename, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import createTelemetry from "@/util/runtimePaths/createTelemetry/index.js";
import retryLocked from "@/util/retryLocked/index.js";
import readSetting from "@/service/telemetry/consent/readSetting/index.js";
import type { TelemetrySetting } from "@/service/telemetry/types/index.js";

const FILE_MODE = 0o600;

/** The tail of the chain; every call joins it so writes in this process run one at a time, in call order. */
let queue: Promise<unknown> = Promise.resolve();

/** Writes the setting to a temp file beside the target, then renames it over the target. */
async function replaceFile({ settingFile, setting }: { settingFile: string; setting: TelemetrySetting }): Promise<void> {
	const tempFile = path.join(
		path.dirname(settingFile),
		`${path.basename(settingFile)}.${process.pid}.${randomBytes(6).toString("hex")}.tmp`,
	);

	try {
		await writeFile(tempFile, `${JSON.stringify(setting, null, 2)}\n`, { encoding: "utf8", mode: FILE_MODE });
		await retryLocked({ run: () => rename(tempFile, settingFile) });
	} catch (error) {
		await rm(tempFile, { force: true });
		throw error;
	}
}

/** One turn of the chain: re-read the file, apply the change, write only when it returned a setting. */
async function applyChange({
	change,
}: {
	change: (current: TelemetrySetting) => TelemetrySetting | null;
}): Promise<TelemetrySetting> {
	const { settingFile } = await createTelemetry();
	const current = await readSetting();

	const next = change(current);
	if (next === null) return current;

	await replaceFile({ settingFile, setting: next });
	return next;
}

/**
 * The one writer of the per-user telemetry setting. Calls are queued on a
 * module-level promise chain, so writes from this process apply in call order
 * (an unawaited `persistOffSwitch` followed by `turnOff` lands in that order).
 * Each turn reads the file fresh, hands it to `change`, and writes the result
 * to a mode-0600 temp file renamed over the original, so a reader sees the old
 * or the new setting, never a mix. `change` returning `null` means no change:
 * nothing is written and the current setting is returned.
 *
 * A turn that rejects (a failed write, a change that throws) rejects its own
 * caller only; the next caller's turn still runs. A failed rename removes its
 * temp file first. Across processes the fresh read keeps the race window to
 * one write.
 */
export default function updateSetting({
	change,
}: {
	change: (current: TelemetrySetting) => TelemetrySetting | null;
}): Promise<TelemetrySetting> {
	const turn = queue.then(() => applyChange({ change }));
	queue = turn.catch(() => undefined);
	return turn;
}
