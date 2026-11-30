import React from "react";
import { describe, it, expect } from "vitest";
import { render } from "ink-testing-library";
import TreePanel from "./index.js";
import type { FlatNode } from "@/cli/tree/flattenTree/index.js";
import type { AideFile } from "@/types/index.js";

function fileRow(
	relativePath: string,
	type: AideFile["type"],
	workStatus?: AideFile["workStatus"],
	alignment?: AideFile["alignment"],
	approval?: AideFile["approval"],
	description?: string,
): FlatNode {
	return {
		depth: 1,
		node: {
			kind: "file",
			file: {
				path: `/mock/${relativePath}`,
				relativePath,
				type,
				summary: "",
				...(workStatus ? { workStatus } : {}),
				...(alignment ? { alignment } : {}),
				...(approval ? { approval } : {}),
				...(description ? { description } : {}),
			},
		},
	};
}

function dirRow(
	path: string,
	intentAlignment?: AideFile["alignment"],
	approval?: AideFile["approval"],
	description?: string,
): FlatNode {
	return {
		depth: 0,
		node: {
			kind: "dir",
			path,
			children: [fileRow(`${path}/.aide`, "intent", undefined, intentAlignment, approval, description).node],
		},
	};
}

function renderRows(nodes: FlatNode[], width = 120): string {
	const { lastFrame } = render(
		<TreePanel
			visibleNodes={nodes}
			cursorIndex={0}
			searchFilter=""
			isDeepView={false}
			expandedDirs={new Set()}
			cursorOnDir={false}
			cursorDirExpanded={false}
			width={width}
		/>,
	);
	return lastFrame() ?? "";
}

describe("TreePanel plan and todo tags", () => {
	it.each(["proposed", "approved", "completed", "abandoned"] as const)(
		"renders a plan with workStatus %s as [plan: %s]",
		(workStatus) => {
			expect(renderRows([fileRow("src/plan.aide", "plan", workStatus)])).toContain(`plan.aide [plan: ${workStatus}]`);
		},
	);

	it.each(["proposed", "approved", "completed", "abandoned"] as const)(
		"renders a todo with workStatus %s as [todo: %s]",
		(workStatus) => {
			expect(renderRows([fileRow("src/todo.aide", "todo", workStatus)])).toContain(`todo.aide [todo: ${workStatus}]`);
		},
	);

	it("keeps the plain [plan] and [todo] tags when there is no workStatus", () => {
		const frame = renderRows([fileRow("src/plan.aide", "plan"), fileRow("src/todo.aide", "todo")]);
		expect(frame).toContain("plan.aide [plan]");
		expect(frame).toContain("todo.aide [todo]");
	});

	it("never puts a workStatus inside an intent tag", () => {
		expect(renderRows([fileRow("src/.aide", "intent", "approved")])).toContain(".aide [intent]");
	});
});

describe("TreePanel alignment badge", () => {
	describe("file rows", () => {
		it("renders [aligned] after the intent tag for an aligned spec", () => {
			expect(renderRows([fileRow("src/.aide", "intent", undefined, "aligned")])).toContain(".aide [intent] [aligned]");
		});

		it("renders [misaligned] after the intent tag for a misaligned spec", () => {
			expect(renderRows([fileRow("src/.aide", "intent", undefined, "misaligned")])).toContain(".aide [intent] [misaligned]");
		});

		it("renders no badge for an unreviewed spec", () => {
			const frame = renderRows([fileRow("src/.aide", "intent", undefined, "unreviewed")]);
			expect(frame).toContain(".aide [intent]");
			expect(frame).not.toContain("aligned]");
			expect(frame).not.toContain("unreviewed");
		});

		it("renders no badge when alignment is absent", () => {
			const frame = renderRows([fileRow("src/.aide", "intent")]);
			expect(frame).toContain(".aide [intent]");
			expect(frame).not.toContain("aligned]");
		});
	});

	describe("directory row", () => {
		it("renders [aligned] when the intent spec of the dir is aligned", () => {
			expect(renderRows([dirRow("src/cli", "aligned")])).toContain("src/cli/ [aligned]");
		});

		it("renders [misaligned] when the intent spec of the dir is misaligned", () => {
			expect(renderRows([dirRow("src/cli", "misaligned")])).toContain("src/cli/ [misaligned]");
		});

		it("renders no badge when the intent spec of the dir is unreviewed", () => {
			const frame = renderRows([dirRow("src/cli", "unreviewed")]);
			expect(frame).toContain("src/cli/");
			expect(frame).not.toContain("aligned]");
			expect(frame).not.toContain("unreviewed");
		});

		it("renders no badge when the intent spec of the dir has no alignment", () => {
			const frame = renderRows([dirRow("src/cli")]);
			expect(frame).toContain("src/cli/");
			expect(frame).not.toContain("aligned]");
		});
	});
});

describe("TreePanel proposed marker", () => {
	describe("file rows", () => {
		it("renders [intent: proposed] for a proposed intent spec", () => {
			expect(renderRows([fileRow("src/.aide", "intent", undefined, undefined, "proposed")])).toContain(
				".aide [intent: proposed]",
			);
		});

		it.each(["approved", "unreadable", undefined] as const)("keeps the plain [intent] tag for approval %s", (approval) => {
			const frame = renderRows([fileRow("src/.aide", "intent", undefined, undefined, approval)]);
			expect(frame).toContain(".aide [intent]");
			expect(frame).not.toContain("proposed");
		});

		it("renders the proposed tag beside an aligned and a misaligned badge", () => {
			expect(renderRows([fileRow("src/.aide", "intent", undefined, "aligned", "proposed")])).toContain(
				".aide [intent: proposed] [aligned]",
			);
			expect(renderRows([fileRow("src/.aide", "intent", undefined, "misaligned", "proposed")])).toContain(
				".aide [intent: proposed] [misaligned]",
			);
		});

		it("ignores a stray approval on a plan row", () => {
			const frame = renderRows([fileRow("src/plan.aide", "plan", "approved", undefined, "proposed")]);
			expect(frame).toContain("plan.aide [plan: approved]");
			expect(frame).not.toContain("[plan: proposed]");
		});
	});

	describe("directory rows", () => {
		it("renders [proposed] when the intent spec of the dir is proposed", () => {
			expect(renderRows([dirRow("src/cli", undefined, "proposed")])).toContain("src/cli/ [proposed]");
		});

		it.each(["approved", "unreadable", undefined] as const)("renders no marker for approval %s", (approval) => {
			expect(renderRows([dirRow("src/cli", undefined, approval)])).not.toContain("proposed");
		});

		it("renders [proposed] after an aligned and a misaligned badge", () => {
			expect(renderRows([dirRow("src/cli", "aligned", "proposed")])).toContain("src/cli/ [aligned] [proposed]");
			expect(renderRows([dirRow("src/cli", "misaligned", "proposed")])).toContain("src/cli/ [misaligned] [proposed]");
		});

		it("still truncates the description when the width is narrow", () => {
			const description = "a very long description that cannot possibly fit inside the narrow panel width";
			const frame = renderRows([dirRow("src/cli", "aligned", "proposed", description)], 60);
			expect(frame).toContain("src/cli/ [aligned] [proposed] — ");
			expect(frame).toContain("…");
			expect(frame).not.toContain("narrow panel width");
		});
	});
});
