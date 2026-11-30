import describeBlockers from "@/util/specFolder/describeBlockers/index.js";
import type { DiscardRefusal, DiscardResult, Listing } from "../types/index.js";

const FOLDER_WORDING: Readonly<Record<Extract<DiscardRefusal, { kind: "folder" }>["why"], string>> = {
	outside: "is outside the project",
	missing: "does not exist",
	unreadable: "cannot be looked up",
	"not-a-folder": "is not a folder",
	link: "is a link",
	"project-root": "is the project root",
	"aide-folder": "is AIDE's own folder",
	"hidden-or-build": "is a hidden or build folder",
};

/** The project path of one listed entry. */
function projectPath(listing: Listing, rel: string): string {
	return `${listing.folder}/${rel}`;
}

/** The listing's paths in the order a removal takes them: specs, then folders deepest first, the module folder last. */
function removalOrder(listing: Listing): string[] {
	const files = listing.entries.filter((entry) => entry.kind === "file");
	const folders = listing.entries.filter((entry) => entry.kind === "folder").reverse();
	return [...files, ...folders].map((entry) => projectPath(listing, entry.rel)).concat(listing.folder);
}

/** Why a refusal removed nothing, as the lines under its header. */
function describeRefusal(path: string, refusal: DiscardRefusal): string[] {
	switch (refusal.kind) {
		case "folder":
			return [`${path} ${FOLDER_WORDING[refusal.why]}, so it is not a planned module`];
		case "blocked":
			return describeBlockers({ blockers: refusal.blockers });
		case "no-spec":
			return [`${path} holds no intent spec of its own, so it is not a planned module`];
		case "stale-confirm":
			return [
				"What is on disk is not what was listed, or the confirm code is not from a listing. List it again with the same path and no confirm.",
			];
	}
}

/**
 * Turns a `DiscardResult` into the tool's plain report text. `isError` is true only
 * for a refusal or a failure; a listing and a removal are not errors. A listing's text
 * holds the confirm code, and a refusal's never does.
 */
export default function formatResult(result: DiscardResult): { text: string; isError: boolean } {
	switch (result.kind) {
		case "listed": {
			const { listing } = result;
			const lines = listing.entries.map((entry) => projectPath(listing, entry.rel));
			return {
				text: [
					`Nothing was removed. aide_discard would remove ${listing.folder} and these intent specs:`,
					...lines,
					`To remove exactly this list, call again with the same path and confirm: ${listing.code}`,
				].join("\n"),
				isError: false,
			};
		}
		case "removed": {
			const lines = removalOrder(result.listing).map((path) => `Removed ${path}`);
			if (result.workLeft !== null) {
				lines.push(
					`The working folder ${result.workLeft} could not be removed. It holds only copies of what was removed, or files others put there, or was changed by something else during the call.`,
				);
			}
			return { text: lines.join("\n"), isError: false };
		}
		case "refused":
			return {
				text: [
					`Discard of ${result.path} was refused. Nothing was removed.`,
					...describeRefusal(result.path, result.refusal),
				].join("\n"),
				isError: true,
			};
		case "failed": {
			const ending =
				result.leftovers.length === 0 ? ["The project is as it was."] : result.leftovers;
			return {
				text: [`Discard of ${result.path} failed: ${result.error}`, ...ending].join("\n"),
				isError: true,
			};
		}
	}
}
