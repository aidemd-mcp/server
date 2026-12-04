import { randomUUID } from "node:crypto";
import updateSetting from "@/service/telemetry/consent/shared/updateSetting/index.js";

/**
 * Gives the install a new random id (brief commitment 5) and resolves it. The
 * id is drawn again until it differs from the current one, so a reset never
 * reuses an earlier id; when none exists yet, any id will do. Nothing else in
 * the setting changes.
 */
export default async function resetId(): Promise<{ installId: string }> {
	const setting = await updateSetting({
		change: (current) => {
			let installId = randomUUID();
			while (installId === current.installId) installId = randomUUID();
			return { ...current, installId };
		},
	});

	// `change` always writes an id, so the returned setting carries one.
	return { installId: setting.installId as string };
}
