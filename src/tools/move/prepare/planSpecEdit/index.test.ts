import { describe, expect, it } from "vitest";
import type { SpecFile } from "@/util/specFolder/types/index.js";
import planSpecEdit from "./index.js";

function makeSpec(content: string, rel = ".aide"): SpecFile {
	return { rel, bytes: Buffer.from(content, "utf8"), content, approval: "none" };
}

function planOk(spec: SpecFile) {
	const result = planSpecEdit({ spec, from: "src/old", to: "src/new" });
	if (result.kind !== "ok") throw new Error(`expected ok, got refused: ${result.refusal.kind}`);
	return result;
}

describe("planSpecEdit", () => {
	it("plans the reset and the scope in one edit and names the file before the move", () => {
		const content = "---\nscope: src/old/child\nalignment: aligned\napproval: approved\n---\nbody\n";
		const result = planOk(makeSpec(content, "child/.aide"));
		expect(result.edit?.rel).toBe("child/.aide");
		expect(result.edit?.original.equals(Buffer.from(content, "utf8"))).toBe(true);
		expect(result.edit?.next.toString("utf8")).toBe(
			"---\nscope: src/new/child\nalignment: unreviewed\napproval: proposed\n---\nbody\n",
		);
		expect(result.change).toEqual({
			file: "src/old/child/.aide",
			resets: [
				{ field: "alignment", from: "aligned", to: "unreviewed" },
				{ field: "approval", from: "approved", to: "proposed" },
			],
			scope: { from: "src/old/child", to: "src/new/child" },
		});
		expect(result.keptScope).toBeNull();
	});

	it("gives no edit and the kept scope for a spec already proposed and unreviewed with another scope", () => {
		const content = "---\nscope: docs\nalignment: unreviewed\napproval: proposed\n---\nbody\n";
		const result = planOk(makeSpec(content));
		expect(result).toEqual({ kind: "ok", edit: null, change: null, keptScope: "docs" });
	});

	it("plans a scope-only edit when the values are already reset", () => {
		const content = "---\nscope: src/old\nalignment: unreviewed\napproval: proposed\n---\n";
		const result = planOk(makeSpec(content));
		expect(result.change?.resets).toEqual([]);
		expect(result.change?.scope).toEqual({ from: "src/old", to: "src/new" });
	});

	it("plans a values-only edit when the scope is another path", () => {
		const result = planOk(makeSpec("---\nscope: docs\nalignment: aligned\napproval: proposed\n---\n"));
		expect(result.change?.scope).toBeNull();
		expect(result.keptScope).toBe("docs");
	});

	it("refuses a spec with no frontmatter as cannot-correct naming it", () => {
		const result = planSpecEdit({ spec: makeSpec("# prose\n", "a/.aide"), from: "src/old", to: "src/new" });
		expect(result).toMatchObject({ kind: "refused", refusal: { kind: "cannot-correct", file: "src/old/a/.aide" } });
	});

	it("refuses a scope that names the old path across lines, naming the spec", () => {
		const content = "---\nscope: >-\n  src/old\nalignment: unreviewed\napproval: proposed\n---\n";
		const result = planSpecEdit({ spec: makeSpec(content), from: "src/old", to: "src/new" });
		expect(result).toMatchObject({ kind: "refused", refusal: { kind: "cannot-correct", file: "src/old/.aide" } });
	});

	it("never raises a value: every planned reset ends proposed or unreviewed", () => {
		const contents = [
			"---\nalignment: misaligned\n---\n",
			"---\nstatus: aligned\napproval: approved\n---\n",
			"---\nscope: src/old\n---\n",
		];
		for (const content of contents) {
			const result = planOk(makeSpec(content));
			const resets = result.change?.resets ?? [];
			expect(resets.every((reset) => reset.to === "proposed" || reset.to === "unreviewed")).toBe(true);
		}
	});

	it("keeps a spec's CRLF endings and byte order mark in the new bytes", () => {
		const content = "﻿---\r\nscope: src/old\r\nalignment: aligned\r\napproval: approved\r\n---\r\nbody\r\n";
		const result = planOk(makeSpec(content));
		expect(result.edit?.next.toString("utf8")).toBe(
			"﻿---\r\nscope: src/new\r\nalignment: unreviewed\r\napproval: proposed\r\n---\r\nbody\r\n",
		);
	});
});
