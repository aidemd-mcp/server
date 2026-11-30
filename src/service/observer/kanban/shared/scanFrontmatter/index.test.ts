import { describe, expect, it } from "vitest";
import { parse } from "yaml";
import scanFrontmatter from "./index.js";

/** The speed fixture's frontmatter block. */
const SPEED_BLOCK = "priority: p2\nsprint: s1\nepic: auth\ntags: [a, b]\nupdated: 2026-11-01";

/** The kanban create guide's task template, filled in. */
const TEMPLATE_BLOCK = [
	"project: aidemd-mcp",
	"priority: p1",
	"type: feature",
	"sprint: s4",
	"epic: auth",
	"blocked-by: [schema-v2, db-migrate]",
	"related: [export-csv]",
	"target: 2026-12-15",
	"created: 2026-11-22T10:00:00",
	"updated: 2026-11-29T09:30:00",
].join("\n");

describe("scanFrontmatter parity with yaml", () => {
	it.each([
		["the speed fixture block", SPEED_BLOCK],
		["the create guide template", TEMPLATE_BLOCK],
		["tags as a block list at indent 0", "priority: p2\ntags:\n- a\n- b\nepic: auth"],
		["tags as a block list at indent 2", "priority: p2\ntags:\n  - a\n  - b\nepic: auth"],
		["a block list as the last entry", "priority: p2\ntags:\n  - alpha beta\n  - gamma"],
		["single-quoted values", "title: 'Hello: world # x'\ntype: 'feature'"],
		["double-quoted values", 'title: "Hello: world # x"\ntype: "feature"'],
		["an empty quoted string", "title: ''\nother: \"\""],
		["an empty flow list", "tags: []\npriority: p2"],
		["quoted items in a flow list", "tags: [\"a b\", 'c']"],
		["keys with dashes and underscores", "blocked-by: [a]\nsome_key: v-1\nk2: x"],
		["CRLF line endings", "priority: p2\r\nepic: auth\r\ntags: [a]"],
		["blank lines between entries", "priority: p2\n\nepic: auth\n"],
		["path-like and colon-bearing plain values", "url: a/b.c\nclock: 12:30\nver: 1.2.3\nrange: a:b"],
		["words YAML 1.2 keeps as strings", "a: yes\nb: no\nc: on\nd: off\ne: Null_x\nf: truex"],
		["a colon inside a flow item", "tags: [a:b, c]"],
		["a timestamp", "updated: 2026-11-29T10:00:00"],
		["flow list with padding", "tags: [ a , b ]"],
	])("%s", (_name, block) => {
		const scanned = scanFrontmatter(block);
		expect(scanned).not.toBeNull();
		expect(scanned).toEqual(parse(block));
	});
});

describe("scanFrontmatter outside the grammar", () => {
	it.each([
		["a comment line", "# note\na: b"],
		["a trailing comment", "a: b # note"],
		["a duplicate key", "a: b\na: c"],
		["mixed list indents", "a:\n  - x\n- y"],
		["a key with no value and no items", "a:"],
		["an empty key before another entry", "a:\nb: c"],
		["an integer", "a: 1"],
		["a float", "a: 1.5"],
		["a boolean", "a: true"],
		["a capitalised boolean", "a: False"],
		["a null", "a: null"],
		["a hex integer", "a: 0x1F"],
		["an octal integer", "a: 0o17"],
		["an exponent float", "a: 1e3"],
		["a trailing-dot float", "a: 1."],
		["a number in a flow list", "a: [1, b]"],
		["a nested colon value", "title: a: b"],
		["a trailing colon", "title: a:"],
		["a block scalar", "a: |\n  text"],
		["an anchor", "a: &x b"],
		["an alias", "a: *x"],
		["a tag", "a: !!str b"],
		["an indented continuation", "a: b\n  c"],
		["a whitespace-only line", "a: b\n  \nc: d"],
		["a leading-space value", "a:  b"],
		["a trailing-space value", "a: b "],
		["an empty value after the space", "a: "],
		["non-ASCII plain text", "a: caf\u00e9"],
		["non-ASCII quoted text", 'a: "caf\u00e9"'],
		["an empty flow item", "a: [a,,b]"],
		["a trailing comma in a flow list", "a: [a,]"],
		["a nested flow list", "a: [[a]]"],
		["a flow mapping", "a: {b: c}"],
		["a backslash in a double-quoted string", 'a: "b\\n"'],
		["an apostrophe in a single-quoted string", "a: 'it''s'"],
		["a list item outside a list", "- a\nb: c"],
		["a list item after a scalar entry", "a: b\n- c"],
		["a nested mapping", "a:\n  b: c"],
		["a key starting with a digit", "1a: b"],
		["a boolean key", "true: a"],
		["a tab-indented list", "a:\n\t- b"],
		["a document marker", "---\na: b"],
		["an empty block", ""],
		["only blank lines", "\n\n"],
	])("returns null for %s", (_name, block) => {
		expect(scanFrontmatter(block)).toBeNull();
	});
});
