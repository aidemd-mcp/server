import { lstat } from "node:fs/promises";

/**
 * Whether nothing is at `abs`: `lstat` answers that it does not exist. A link counts as
 * something, and so does any other answer, a failure included, so a "free" place is
 * never a guess.
 */
export default async function isFree({ abs }: { abs: string }): Promise<boolean> {
	try {
		await lstat(abs);
		return false;
	} catch (error) {
		return (error as NodeJS.ErrnoException).code === "ENOENT";
	}
}
