import { describe, expect, it } from "vitest";
import parseFrontmatter from "@/util/parseFrontmatter/index.js";
import correctScope from "./index.js";

const FROM = "src/old";
const TO = "src/new";

function withScope(scopeText: string | null): string {
	const lines = ["---"];
	if (scopeText !== null) lines.push(scopeText);
	lines.push("alignment: unreviewed", "---", "", "body", "");
	return lines.join("\n");
}

function correctOk(content: string, to = TO) {
	const result = correctScope({ content, from: FROM, to });
	if (result.kind !== "ok") throw new Error(`expected ok, got refused: ${result.detail}`);
	return result;
}

describe("correctScope — scopes that move", () => {
	it.each([
		{ name: "equal", scopeLine: "scope: src/old", after: "src/new" },
		{ name: "under", scopeLine: "scope: src/old/child", after: "src/new/child" },
		{ name: "glob under", scopeLine: "scope: src/old/**", after: "src/new/**" },
		{ name: "trailing slash", scopeLine: "scope: src/old/", after: "src/new" },
		{ name: "backslashes", scopeLine: "scope: src\\old\\child", after: "src/new/child" },
		{ name: "leading ./", scopeLine: "scope: ./src/old", after: "src/new" },
		{ name: "single quoted", scopeLine: "scope: 'src/old/a'", after: "src/new/a" },
		{ name: "double quoted", scopeLine: 'scope: "src/old"', after: "src/new" },
	])("$name", ({ scopeLine, after }) => {
		const content = withScope(scopeLine);
		const result = correctOk(content);
		expect(parseFrontmatter(result.content).frontmatter?.scope).toBe(after);
		expect(result.scope).toEqual({ from: scopeLine.replace(/^scope: /, "").replace(/^['"]|['"]$/g, ""), to: after });
		expect(result.kept).toBeNull();
		expect(result.content.replace(/^scope: .*$/m, "")).toBe(content.replace(/^scope: .*$/m, ""));
	});

	it("keeps every other byte, CRLF included", () => {
		const content = withScope("scope: src/old").replace(/\n/g, "\r\n");
		const result = correctOk(content);
		expect(result.content).toBe(content.replace("scope: src/old", "scope: src/new"));
	});

	it("moves a scope in a spec that starts with a byte order mark", () => {
		const content = `﻿${withScope("scope: src/old")}`;
		expect(correctOk(content).content).toBe(content.replace("scope: src/old", "scope: src/new"));
	});

	it("drops a trailing comment on the scope line with the line", () => {
		const result = correctOk(withScope("scope: src/old # the old place"));
		expect(result.content).toContain("scope: src/new\n");
		expect(result.content).not.toContain("the old place");
	});
});

describe("correctScope — scopes that stay", () => {
	it.each([
		{ name: "a sibling sharing the prefix", scope: "src/older" },
		{ name: "an ancestor", scope: "src" },
		{ name: "the root", scope: "." },
		{ name: "another folder", scope: "docs/guide" },
		{ name: "the same name in another letter case", scope: "src/Old" },
	])("keeps $name", ({ scope }) => {
		const content = withScope(`scope: ${scope}`);
		const result = correctOk(content);
		expect(result.content).toBe(content);
		expect(result.scope).toBeNull();
		expect(result.kept).toBe(scope);
	});

	it("has neither a change nor a kept scope when there is none", () => {
		const content = withScope(null);
		const result = correctOk(content);
		expect(result).toEqual({ kind: "ok", content, scope: null, kept: null });
	});

	it("keeps a multi-line scope that is another path", () => {
		const content = withScope("scope: >-\n  docs/guide");
		const result = correctOk(content);
		expect(result.content).toBe(content);
		expect(result.kept).toBe("docs/guide");
	});

	it("has nothing to correct in a file with no frontmatter", () => {
		const result = correctOk("# prose only\n");
		expect(result.scope).toBeNull();
		expect(result.kept).toBeNull();
	});
});

describe("correctScope — writing and refusing", () => {
	it("refuses a multi-line scope equal to the old path", () => {
		const result = correctScope({ content: withScope("scope: >-\n  src/old"), from: FROM, to: TO });
		expect(result.kind).toBe("refused");
	});

	it("refuses frontmatter that does not parse", () => {
		expect(correctScope({ content: "---\nscope: [unclosed\n---\n", from: FROM, to: TO }).kind).toBe("refused");
	});

	it.each([
		{ name: "a hash after a space", to: "src/a #b" },
		{ name: "a colon and a space", to: "src/a: b" },
		{ name: "a leading at sign", to: "@scoped/pkg" },
		{ name: "a leading bracket", to: "[odd]/folder" },
	])("quotes a new path with $name so it reads back exactly", ({ to }) => {
		const result = correctOk(withScope("scope: src/old"), to);
		expect(parseFrontmatter(result.content).frontmatter?.scope).toBe(to);
		expect(result.content).toContain(`scope: "${to}"`);
	});

	it("writes a plain path without quotes", () => {
		expect(correctOk(withScope("scope: src/old")).content).toContain("scope: src/new\n");
	});
});
