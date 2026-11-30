import describeBlockers from "@/util/specFolder/describeBlockers/index.js";
import type { FileChange, MovePlan, MoveRefusal, MoveResult } from "../types/index.js";

const DESTINATION_WORDING: Readonly<Record<Extract<MoveRefusal["kind"], `destination-${string}`>, string>> = {
	"destination-outside": "The destination is outside the project.",
	"destination-exists": "Something already exists at the destination.",
	"destination-inside": "The destination is the folder itself or inside it.",
	"destination-same": "The destination is the folder's own place.",
	"destination-reserved": "The destination goes through a hidden, build or AIDE folder.",
	"destination-name": "The destination holds a name Windows cannot hold.",
	"destination-unreadable": "The destination cannot be looked up.",
	"destination-under-file": "A file stands where a folder would have to be on the way to the destination.",
};

const SOURCE_WORDING: Readonly<Record<Extract<MoveRefusal, { kind: "source" }>["folder"], string>> = {
	outside: "The folder is outside the project.",
	missing: "The folder does not exist.",
	unreadable: "The folder cannot be looked up.",
	"not-a-folder": "The path is not a folder.",
	link: "The folder is a link.",
	"project-root": "The folder is the project root.",
	"aide-folder": "The folder is AIDE's own folder.",
	"hidden-or-build": "The folder is a hidden or build folder.",
};

/** One change as `{file}: approval approved → proposed, alignment aligned → unreviewed, scope {a} → {b}`. */
function describeChange({ change, file }: { change: FileChange; file: string }): string {
	const parts = change.resets.map((reset) => `${reset.field} ${reset.from} → ${reset.to}`);
	if (change.scope !== null) parts.push(`scope ${change.scope.from} → ${change.scope.to}`);
	return `${file}: ${parts.join(", ")}`;
}

/** A path the plan holds under the old folder, rewritten under `base`. */
function underBase({ plan, file, base }: { plan: MovePlan; file: string; base: string }): string {
	return `${base}/${file.slice(plan.from.length + 1)}`;
}

/** The session record's lines naming the old path, or that the record cannot be read; nothing when it is absent or does not name it. */
function describeSession({ plan }: { plan: MovePlan }): string[] {
	if (plan.session.state === "unreadable") {
		return ["The session record cannot be read, so its lines naming the old path are not known."];
	}
	if (plan.session.state === "absent" || plan.session.lines.length === 0) return [];
	return [
		"Session record lines naming the old path (not edited):",
		...plan.session.lines.map(({ line, excerpt }) => `  line ${line}: ${excerpt}`),
	];
}

/** The effects a preview and a finished move both report, with files under the folder's old path (preview) or its new one (moved). */
function describePlan({ plan, moved }: { plan: MovePlan; moved: boolean }): string[] {
	const base = moved ? plan.to : plan.from;
	const lines: string[] = [];
	if (plan.newFolders.length > 0) {
		lines.push(moved ? "Folders created:" : "Folders to be created:", ...plan.newFolders.map((folder) => `  ${folder}`));
	}
	lines.push(moved ? "Entries moved:" : "Entries to move:");
	lines.push(...plan.entries.map((entry) => `  ${base}/${entry.rel}${entry.kind === "folder" ? "/" : ""}`));

	if (plan.changes.length > 0) {
		lines.push(
			moved ? "Changes made:" : "Changes:",
			...plan.changes.map((change) => `  ${describeChange({ change, file: underBase({ plan, file: change.file, base }) })}`),
		);
	}
	if (plan.keptScopes.length > 0) {
		lines.push(
			"Scopes left as they are:",
			...plan.keptScopes.map(({ file, scope }) => `  ${underBase({ plan, file, base })}: ${scope}`),
		);
	}
	return [...lines, ...describeSession({ plan })];
}

/** Why a refusal moved nothing, as the lines under its header. */
function describeRefusal({ from, refusal }: { from: string; refusal: MoveRefusal }): string[] {
	switch (refusal.kind) {
		case "source":
			return [`${from}: ${SOURCE_WORDING[refusal.folder]}`];
		case "blocked":
			return describeBlockers({ blockers: refusal.blockers });
		case "no-spec":
			return [`${from} holds no intent spec of its own, so it is not a planned module.`];
		case "cannot-correct":
			return [`${refusal.file} cannot be corrected, so it would arrive untrue: ${refusal.detail}`];
		case "no-spec-above":
			return ["No intent spec lies above the destination, so the folder would belong to nothing."];
		case "stale-confirm":
			return [
				"What is on disk is not what was previewed, or the confirm code is not from a preview. Preview it again with the same from and to and no confirm.",
			];
		default:
			return [DESTINATION_WORDING[refusal.kind]];
	}
}

/**
 * Turns a `MoveResult` into the tool's plain report text. `isError` is true only for a
 * refusal or a failure; a preview and a finished move are not errors. A preview's text
 * holds the confirm code, and no other report does.
 */
export default function formatResult(result: MoveResult): { text: string; isError: boolean } {
	switch (result.kind) {
		case "preview": {
			const { plan } = result;
			return {
				text: [
					"Preview: nothing was moved.",
					`Move ${plan.from} → ${plan.to}`,
					...describePlan({ plan, moved: false }),
					`To carry it out, call again with the same from and to and confirm: ${plan.code}`,
				].join("\n"),
				isError: false,
			};
		}
		case "moved": {
			const { plan } = result;
			const staging =
				result.stagingLeft === null ? [] : [`A staging folder could not be removed and was left: ${result.stagingLeft}`];
			return {
				text: [`Moved ${plan.from} → ${plan.to}`, ...describePlan({ plan, moved: true }), ...staging].join("\n"),
				isError: false,
			};
		}
		case "refused":
			return {
				text: [
					`Move of ${result.from} to ${result.to} was refused. Nothing was moved.`,
					...describeRefusal({ from: result.from, refusal: result.refusal }),
				].join("\n"),
				isError: true,
			};
		case "failed": {
			const ending =
				result.leftovers.length === 0 ? ["The project is as it was."] : ["Not everything could be put back:", ...result.leftovers];
			return { text: [`The move failed: ${result.error}`, ...ending].join("\n"), isError: true };
		}
	}
}
