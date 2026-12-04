/**
 * Whether an environment switch counts as set: its trimmed value is non-empty and, lower-cased,
 * neither `0` nor `false`. A looser value still stops sending, which is the safe side.
 */
export default function isSwitchSet(value: string | undefined): boolean {
	if (value === undefined) return false;
	const trimmed = value.trim().toLowerCase();
	return trimmed !== "" && trimmed !== "0" && trimmed !== "false";
}
