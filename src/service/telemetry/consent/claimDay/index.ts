import updateSetting from "@/service/telemetry/consent/shared/updateSetting/index.js";

/**
 * Records that `day` (UTC `YYYY-MM-DD`) has been handled (brief commitment 5):
 * `lastHandledDay = max(lastHandledDay, day)`, compared as strings, so it only
 * ever moves forward and writes nothing when `day` is not later. Called only
 * by the send path, before it posts.
 *
 * Resolves `{ claimed: true }` only when this call advanced `lastHandledDay`,
 * decided inside the serialized `updateSetting` turn on the freshly read file;
 * `{ claimed: false }` means the day was already claimed (another process got
 * there first) and nothing was written, so the send path posts only days it
 * won.
 *
 * Rejects when the write fails, so the send path never posts a day it did not
 * claim.
 */
export default async function claimDay({ day }: { day: string }): Promise<{ claimed: boolean }> {
	let claimed = false;
	await updateSetting({
		change: (current) => {
			if (current.lastHandledDay !== null && current.lastHandledDay >= day) return null;
			claimed = true;
			return { ...current, lastHandledDay: day };
		},
	});
	return { claimed };
}
