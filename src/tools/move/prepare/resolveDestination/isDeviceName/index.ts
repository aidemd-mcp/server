const DEVICE_NAME = /^(?:con|prn|aux|nul|conin\$|conout\$|(?:com|lpt)[0-9¹²³])$/i;

/**
 * Whether a folder or file name is a Windows device name, which Windows cannot
 * hold as a name whatever follows the first dot or any trailing spaces. Judged
 * the same on every platform, since a project made on one is opened on another.
 */
export default function isDeviceName(segment: string): boolean {
	const stem = (segment.split(".")[0] ?? "").replace(/ +$/, "");
	return DEVICE_NAME.test(stem);
}
