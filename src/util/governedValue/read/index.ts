import { parse } from "yaml";
import findKeyLine from "../../frontmatterBlock/findKeyLine/index.js";
import locate from "../../frontmatterBlock/locate/index.js";
import locateReplace from "../../frontmatterBlock/locateReplace/index.js";
import readLineScalar from "../../frontmatterBlock/readLineScalar/index.js";
import type { Block, BlockLine } from "../../frontmatterBlock/types/index.js";
import { APPROVAL_FIELD, GOVERNED_FIELDS, LEGACY_ALIGNMENT_KEY } from "../fields/index.js";
import listFields from "../listFields/index.js";
import type {
	CurrentValue,
	EditSite,
	GovernedField,
	GovernedKind,
	GovernedRead,
} from "../types/index.js";

/** Narrows a parsed YAML document to a plain key-value mapping. */
function isMapping(parsed: unknown): parsed is Record<string, unknown> {
	return typeof parsed === "object" && parsed !== null && !Array.isArray(parsed);
}

/** Whether the mapping holds the key at its top level. */
function hasKey(map: Record<string, unknown>, key: string): boolean {
	return Object.prototype.hasOwnProperty.call(map, key);
}

/** Index of the block's first key line (a line opening with a letter or underscore), or -1. */
function findFirstKeyLine(lines: BlockLine[]): number {
	return lines.findIndex((line) => /^[A-Za-z_]/.test(line.text));
}

/** Whether the block's first key line is a single-line `scope:`, so a new line may follow it. */
function startsWithSingleLineScope(lines: BlockLine[]): boolean {
	const scopeIndex = findKeyLine({ lines, key: "scope" });
	if (scopeIndex === -1 || scopeIndex !== findFirstKeyLine(lines)) return false;
	return locateReplace({ lines, index: scopeIndex, key: "scope" }).kind === "replace";
}

/**
 * Edit site for an absent alignment or status: right after the opening `---`,
 * except for an intent spec whose first key line is a single-line `scope:`, where
 * the new line follows it (the template order is scope, alignment).
 */
function locateInsert(block: Block, kind: GovernedKind): EditSite {
	if (kind === "intent-spec" && startsWithSingleLineScope(block.lines)) {
		const scope = block.lines[findKeyLine({ lines: block.lines, key: "scope" })];
		if (scope !== undefined) return { kind: "insert", at: scope.termEnd, eol: block.eol };
	}
	return { kind: "insert", at: block.insertAt, eol: block.eol };
}

/**
 * Edit site for an absent approval: right after the alignment line (or the older
 * `status` line when there is no alignment), provided that line is single-line and
 * is the block's first key line or directly follows a first single-line `scope`.
 * That keeps approval inside the shallow scan's head. Otherwise the site an
 * absent alignment would use.
 */
function locateApprovalInsert(block: Block): EditSite {
	const { lines } = block;
	const alignmentIndex = findKeyLine({ lines, key: GOVERNED_FIELDS["intent-spec"].field });
	const alignmentKey = alignmentIndex !== -1 ? GOVERNED_FIELDS["intent-spec"].field : LEGACY_ALIGNMENT_KEY;
	const index = alignmentIndex !== -1 ? alignmentIndex : findKeyLine({ lines, key: LEGACY_ALIGNMENT_KEY });
	const line = lines[index];
	if (line === undefined) return locateInsert(block, "intent-spec");
	if (locateReplace({ lines, index, key: alignmentKey }).kind !== "replace") return locateInsert(block, "intent-spec");

	const first = findFirstKeyLine(lines);
	const followsScope = startsWithSingleLineScope(lines) && index === first + 1;
	if (index !== first && !followsScope) return locateInsert(block, "intent-spec");
	return { kind: "insert", at: line.termEnd, eol: block.eol };
}

/** Classifies what the key holds: a string in the value set, any other present value (the parsed string, else the line text after the colon), or nothing. */
function readCurrent({
	held,
	line,
	key,
	values,
}: {
	held: unknown;
	line: BlockLine | undefined;
	key: string;
	values: readonly string[];
}): CurrentValue {
	if (typeof held === "string" && values.includes(held)) return { state: "set", value: held };
	if (typeof held === "string") return { state: "invalid", raw: held };
	const raw = line !== undefined ? readLineScalar({ line, key }) : String(held ?? "");
	return { state: "invalid", raw };
}

/**
 * Reads a file's governed value and says where it can be edited. Pure: it takes
 * the file's text and kind and touches nothing else, so every reader (the tool,
 * cleanup, discover, validate, scan) sees the same value. With `field` omitted it
 * reads the kind's own alignment or status, including the older `status` name on
 * an intent spec, which is read as the alignment (`legacy`) and, when both names
 * are present, flagged `ambiguous` with `current` taken from `alignment`. Plans,
 * todo lists and briefs read only `status`; an `alignment` key on them is ignored.
 * With `field: "approval"` an intent spec's top-level `approval` key is read alone:
 * `status` is never consulted, `legacy` and `ambiguous` are false, and a block
 * that opens and never closes is unparsable, so a damaged spec cannot read as
 * approved. The body is never consulted: only column-0 lines inside the
 * frontmatter block are matched, and the YAML parser decides what the values are.
 * The edit site carries offsets on the original string for `rewriteFieldLine`.
 * Throws when `kind` does not carry `field`, which is a caller bug.
 */
export default function read({
	content,
	kind,
	field = GOVERNED_FIELDS[kind].field,
}: {
	content: string;
	kind: GovernedKind;
	field?: GovernedField;
}): GovernedRead {
	const entry = listFields({ kind }).find((candidate) => candidate.field === field);
	if (entry === undefined) throw new Error(`kind "${kind}" does not carry the governed field "${field}"`);
	const isApproval = field === APPROVAL_FIELD.field;

	// No block at all: the field is simply absent and there is nowhere to write it.
	const block = locate(content);
	if (block === null) {
		// An opened block that never closes is damage, not absence, on the approval route.
		if (isApproval && content.trimStart().startsWith("---")) {
			return { status: "unparsable", detail: "the frontmatter block is never closed" };
		}
		return {
			status: "ok",
			field,
			current: { state: "not-set" },
			legacy: false,
			ambiguous: false,
			edit: { kind: "none", reason: "no-frontmatter" },
		};
	}

	// The parser decides what the keys hold; duplicate keys and bad YAML land here as errors.
	let parsed: unknown;
	try {
		parsed = parse(block.yaml);
	} catch (err) {
		return { status: "unparsable", detail: err instanceof Error ? err.message : String(err) };
	}
	if (!isMapping(parsed)) {
		return { status: "unparsable", detail: "the frontmatter is not a YAML mapping" };
	}

	// Intent specs read alignment first, then the older status name; both present is ambiguous. Approval has no older name.
	const holdsField = hasKey(parsed, field);
	const holdsLegacy = kind === "intent-spec" && !isApproval && hasKey(parsed, LEGACY_ALIGNMENT_KEY);
	const ambiguous = holdsField && holdsLegacy;
	const legacy = !holdsField && holdsLegacy;

	if (!holdsField && !holdsLegacy) {
		return {
			status: "ok",
			field,
			current: { state: "not-set" },
			legacy: false,
			ambiguous: false,
			edit: isApproval ? locateApprovalInsert(block) : locateInsert(block, kind),
		};
	}

	const key = legacy ? LEGACY_ALIGNMENT_KEY : field;
	const index = findKeyLine({ lines: block.lines, key });
	return {
		status: "ok",
		field,
		current: readCurrent({ held: parsed[key], line: block.lines[index], key, values: entry.values }),
		legacy,
		ambiguous,
		edit: locateReplace({ lines: block.lines, index, key }),
	};
}
