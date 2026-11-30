import type { SpecFile } from "@/util/specFolder/types/index.js";
import type { FileChange, FileEdit, MoveRefusal } from "../../types/index.js";
import correctScope from "./correctScope/index.js";
import resetValues from "./resetValues/index.js";

type Outcome =
	| { kind: "ok"; edit: FileEdit | null; change: FileChange | null; keptScope: string | null }
	| { kind: "refused"; refusal: MoveRefusal };

/**
 * Plans one intent spec's correction for its new place, from the bytes and text
 * `specFolder/inspect` read: `resetValues` first, then `correctScope` on its result.
 * A refusal of either is `cannot-correct`, naming the spec by its project path
 * before the move. A spec that needs no change gives no edit and no change; a scope
 * it keeps is still reported. Pure: nothing is written, and no value is ever raised.
 */
export default function planSpecEdit({ spec, from, to }: { spec: SpecFile; from: string; to: string }): Outcome {
	const file = `${from}/${spec.rel}`;

	const reset = resetValues({ content: spec.content });
	if (reset.kind === "refused") return { kind: "refused", refusal: { kind: "cannot-correct", file, detail: reset.detail } };

	const corrected = correctScope({ content: reset.content, from, to });
	if (corrected.kind === "refused") return { kind: "refused", refusal: { kind: "cannot-correct", file, detail: corrected.detail } };

	if (corrected.content === spec.content) return { kind: "ok", edit: null, change: null, keptScope: corrected.kept };

	return {
		kind: "ok",
		edit: { rel: spec.rel, original: spec.bytes, next: Buffer.from(corrected.content, "utf8") },
		change: { file, resets: reset.resets, scope: corrected.scope },
		keptScope: corrected.kept,
	};
}
