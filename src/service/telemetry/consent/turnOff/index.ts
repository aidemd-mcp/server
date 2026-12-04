import updateSetting from "@/service/telemetry/consent/shared/updateSetting/index.js";

/**
 * A human turns telemetry off (brief commitment 5): `enabled: false`,
 * `disabledBy: "user"`. Allowed everywhere, including CI and non-interactive
 * runs. Writes nothing when the setting already says exactly that.
 */
export default async function turnOff(): Promise<void> {
	await updateSetting({
		change: (current) => {
			if (!current.enabled && current.disabledBy === "user") return null;
			return { ...current, enabled: false, disabledBy: "user" };
		},
	});
}
