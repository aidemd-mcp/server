import type { Work } from "../../types/index.js";

/**
 * The sentence for a work folder that something else changed during the call. Short, it is
 * the difference a step stops on; with `advice` it is the line a report carries, telling the
 * reader that nothing more was done in the folder and what to look at before removing it.
 */
export default function describeDisturbed({ work, advice }: { work: Work; advice: boolean }): string {
	const changed = `The working folder ${work.abs} was changed by something else during this call`;
	return advice
		? `${changed}, so nothing more was done in it. Look inside it, and where its folders lead, before removing it.`
		: `${changed}.`;
}
