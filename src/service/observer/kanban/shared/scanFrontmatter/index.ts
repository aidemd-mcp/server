/** A plain scalar: first character a letter, digit or underscore, the rest from a small safe set. */
const PLAIN_SCALAR = /^[A-Za-z0-9_][A-Za-z0-9 _./:+-]*$/;

/** The plain scalars the YAML 1.2 core schema resolves to null or a boolean. */
const NULL_OR_BOOLEAN = /^(?:null|Null|NULL|true|True|TRUE|false|False|FALSE)$/;

/** The plain scalars the YAML 1.2 core schema resolves to a number: decimal, octal and hex ints, floats. */
const NUMBER = /^(?:[-+]?[0-9]+|0o[0-7]+|0x[0-9a-fA-F]+|[-+]?(?:\.[0-9]+|[0-9]+(?:\.[0-9]*)?)(?:[eE][-+]?[0-9]+)?)$/;

/** A single-quoted string with printable ASCII inside and no `'`. */
const SINGLE_QUOTED = /^'([ -&(-~]*)'$/;

/** A double-quoted string with printable ASCII inside and no `"` or `\`. */
const DOUBLE_QUOTED = /^"([ !#-[\]-~]*)"$/;

/** An entry line: a key at column 0, then `:` and either the end of the line or one space and a value. */
const ENTRY = /^([A-Za-z][A-Za-z0-9_-]*):(?: (.*))?$/;

/** A block list item: spaces, `- `, then the item text. */
const LIST_ITEM = /^( *)- (.*)$/;

/** Marks a value that is outside the scanner's grammar. */
const OUTSIDE = Symbol("outside");

/** Reads one scalar: a quoted string or a plain scalar `yaml` keeps as a string; OUTSIDE for anything else. */
function readScalar(text: string): string | typeof OUTSIDE {
	const single = SINGLE_QUOTED.exec(text);
	if (single) return single[1];
	const double = DOUBLE_QUOTED.exec(text);
	if (double) return double[1];

	if (!PLAIN_SCALAR.test(text)) return OUTSIDE;
	if (text.endsWith(" ") || text.endsWith(":") || text.includes(": ")) return OUTSIDE;
	if (NULL_OR_BOOLEAN.test(text) || NUMBER.test(text)) return OUTSIDE;
	return text;
}

/** Reads a flow list `[a, b]`; OUTSIDE when any item is not a scalar or is empty. */
function readFlowList(text: string): string[] | typeof OUTSIDE {
	const inner = text.slice(1, -1);
	if (inner === "") return [];

	const items: string[] = [];
	for (const raw of inner.split(",")) {
		const item = readScalar(raw.replace(/^ +| +$/g, ""));
		if (item === OUTSIDE) return OUTSIDE;
		items.push(item);
	}
	return items;
}

/** Reads the value after `key: `: a flow list or one scalar. */
function readValue(text: string): string | string[] | typeof OUTSIDE {
	if (text.startsWith("[") && text.endsWith("]")) return readFlowList(text);
	return readScalar(text);
}

/**
 * Fast path for flat task frontmatter. Reads a block of `key: scalar`, `key: [a, b]` and
 * `key:` + `- item` lines and returns the mapping `yaml`'s `parse` returns for the same text; returns
 * null for anything outside that grammar (comments, nesting, block scalars, anchors, numbers,
 * booleans, nulls, duplicate keys, an empty block), so the caller takes the YAML path. Never throws.
 */
export default function scanFrontmatter(block: string): Record<string, unknown> | null {
	const mapping: Record<string, unknown> = {};
	let entries = 0;
	let listKey: string | null = null;
	let listIndent: string | null = null;

	for (const line of block.split(/\r?\n/)) {
		if (line === "") continue;

		const entry = ENTRY.exec(line);
		if (entry) {
			if (listKey !== null && (mapping[listKey] as string[]).length === 0) return null;
			listKey = null;
			listIndent = null;

			const key = entry[1];
			if (Object.hasOwn(mapping, key) || NULL_OR_BOOLEAN.test(key)) return null;
			entries += 1;
			if (entry[2] === undefined) {
				mapping[key] = [];
				listKey = key;
				continue;
			}
			const value = readValue(entry[2]);
			if (value === OUTSIDE) return null;
			mapping[key] = value;
			continue;
		}

		const item = LIST_ITEM.exec(line);
		if (!item || listKey === null) return null;
		if (listIndent !== null && item[1] !== listIndent) return null;
		listIndent = item[1];

		const value = readScalar(item[2]);
		if (value === OUTSIDE) return null;
		(mapping[listKey] as string[]).push(value);
	}

	if (listKey !== null && (mapping[listKey] as string[]).length === 0) return null;
	return entries === 0 ? null : mapping;
}
