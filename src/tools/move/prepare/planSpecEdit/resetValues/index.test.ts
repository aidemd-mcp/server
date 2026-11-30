import { describe, expect, it } from "vitest";
import resetValues from "./index.js";

function resetOk(content: string) {
	const result = resetValues({ content });
	if (result.kind !== "ok") throw new Error(`expected ok, got refused: ${result.detail}`);
	return result;
}

/** Lines of `after` that are not in `before`, in order. */
function addedLines(before: string, after: string): string[] {
	const known = before.split(/\r?\n/);
	return after.split(/\r?\n/).filter((line) => !known.includes(line));
}

/** Lines of `before` that are not in `after`, in order. */
function removedLines(before: string, after: string): string[] {
	return addedLines(after, before);
}

const BODY = "\nbody text\n";

function spec({ alignment, approval }: { alignment?: string; approval?: string }): string {
	const lines = ["---", "scope: src/old"];
	if (alignment !== undefined) lines.push(alignment);
	if (approval !== undefined) lines.push(approval);
	lines.push("intent: it does a thing", "---");
	return lines.join("\n") + BODY;
}

describe("resetValues — every starting approval and alignment", () => {
	it.each([
		{ alignment: "aligned", approval: "approved", added: ["alignment: unreviewed", "approval: proposed"] },
		{ alignment: "misaligned", approval: "approved", added: ["alignment: unreviewed", "approval: proposed"] },
		{ alignment: "unreviewed", approval: "approved", added: ["approval: proposed"] },
		{ alignment: "aligned", approval: "proposed", added: ["alignment: unreviewed"] },
		{ alignment: "unreviewed", approval: "proposed", added: [] },
	])("alignment $alignment, approval $approval", ({ alignment, approval, added }) => {
		const content = spec({ alignment: `alignment: ${alignment}`, approval: `approval: ${approval}` });
		const result = resetOk(content);
		expect(addedLines(content, result.content)).toEqual(added);
		expect(result.resets.map((reset) => `${reset.field} ${reset.from} -> ${reset.to}`)).toEqual(
			[
				alignment === "unreviewed" ? null : `alignment ${alignment} -> unreviewed`,
				approval === "approved" ? "approval approved -> proposed" : null,
			].filter((line) => line !== null),
		);
	});

	it("records proposed for a spec with no approval line and leaves an unreviewed alignment", () => {
		const content = spec({ alignment: "alignment: unreviewed" });
		const result = resetOk(content);
		expect(addedLines(content, result.content)).toEqual(["approval: proposed"]);
		expect(result.resets).toEqual([{ field: "approval", from: "not set", to: "proposed" }]);
	});

	it("inserts both lines for a spec recording nothing", () => {
		const content = spec({});
		const result = resetOk(content);
		expect(addedLines(content, result.content).sort()).toEqual(["alignment: unreviewed", "approval: proposed"]);
		expect(removedLines(content, result.content)).toEqual([]);
		expect(result.resets).toEqual([
			{ field: "alignment", from: "not set", to: "unreviewed" },
			{ field: "approval", from: "not set", to: "proposed" },
		]);
	});

	it("moves a legacy status alignment to the current name", () => {
		const content = spec({ alignment: "status: aligned", approval: "approval: proposed" });
		const result = resetOk(content);
		expect(removedLines(content, result.content)).toEqual(["status: aligned"]);
		expect(addedLines(content, result.content)).toEqual(["alignment: unreviewed"]);
		expect(result.resets).toEqual([{ field: "alignment", from: "aligned (recorded as status)", to: "unreviewed" }]);
	});

	it("renames even a legacy status that already says unreviewed", () => {
		const content = spec({ alignment: "status: unreviewed", approval: "approval: proposed" });
		const result = resetOk(content);
		expect(addedLines(content, result.content)).toEqual(["alignment: unreviewed"]);
	});

	it("leaves an approval that is not a value alone and resets nothing for it", () => {
		const content = spec({ alignment: "alignment: unreviewed", approval: "approval: maybe" });
		const result = resetOk(content);
		expect(result.content).toBe(content);
		expect(result.resets).toEqual([]);
	});

	it("never writes a value other than proposed or unreviewed", () => {
		const contents = [
			spec({ alignment: "alignment: aligned", approval: "approval: approved" }),
			spec({ alignment: "status: misaligned" }),
			spec({}),
		];
		for (const content of contents) {
			const result = resetOk(content);
			expect(result.resets.every((reset) => reset.to === "proposed" || reset.to === "unreviewed")).toBe(true);
		}
	});
});

describe("resetValues — refusals", () => {
	it("refuses an alignment recorded under both names", () => {
		const result = resetValues({ content: spec({ alignment: "alignment: aligned", approval: "status: aligned" }) });
		expect(result.kind).toBe("refused");
		if (result.kind === "refused") expect(result.detail).toContain("alignment");
	});

	it("refuses a spec with no frontmatter", () => {
		expect(resetValues({ content: "# only prose\n" }).kind).toBe("refused");
	});

	it("refuses frontmatter that does not parse", () => {
		expect(resetValues({ content: "---\nscope: [unclosed\n---\n" }).kind).toBe("refused");
	});

	it("refuses an alignment that spans lines", () => {
		const content = "---\nscope: src/old\nalignment:\n  aligned\n---\n";
		expect(resetValues({ content }).kind).toBe("refused");
	});
});

describe("resetValues — bytes", () => {
	it("keeps CRLF line endings and changes exactly the expected lines", () => {
		const content = spec({ alignment: "alignment: aligned", approval: "approval: approved" }).replace(/\n/g, "\r\n");
		const result = resetOk(content);
		expect(result.content).toBe(content.replace("alignment: aligned", "alignment: unreviewed").replace("approval: approved", "approval: proposed"));
		expect(result.content.includes("\r\n")).toBe(true);
		expect(result.content.replace(/\r\n/g, "")).not.toContain("\n");
	});

	it("inserts lines with CRLF into a CRLF spec", () => {
		const content = spec({}).replace(/\n/g, "\r\n");
		const result = resetOk(content);
		expect(result.content.replace(/\r\n/g, "")).not.toContain("\n");
		expect(result.content).toContain("alignment: unreviewed\r\n");
		expect(result.content).toContain("approval: proposed\r\n");
	});

	it("keeps a byte order mark", () => {
		const content = `﻿${spec({ alignment: "alignment: aligned", approval: "approval: approved" })}`;
		const result = resetOk(content);
		expect(result.content.startsWith("﻿---")).toBe(true);
		expect(addedLines(content, result.content)).toEqual(["alignment: unreviewed", "approval: proposed"]);
	});

	it("leaves the body and the other keys as they were", () => {
		const content = spec({ alignment: "alignment: aligned", approval: "approval: approved" });
		const result = resetOk(content);
		expect(result.content).toContain("scope: src/old\n");
		expect(result.content).toContain("intent: it does a thing\n");
		expect(result.content.endsWith(BODY)).toBe(true);
	});
});
