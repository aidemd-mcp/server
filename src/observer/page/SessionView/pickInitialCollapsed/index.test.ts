import { describe, expect, it } from "vitest";
import type { ModuleRow } from "@/observer/page/types/index.js";
import pickInitialCollapsed from "./index.js";

function makeModule(folder: string, approval?: ModuleRow["approval"]): ModuleRow {
	return {
		folder,
		label: folder,
		description: null,
		alignment: null,
		intentFile: null,
		brief: null,
		plan: null,
		todo: null,
		research: null,
		malformed: [],
		approval,
	};
}

/** The root, `src` with `src/m0`..`src/m<count-1>` leaves, a second parent `lib` with one leaf, and `src/m0/inner`. */
function makeLarge({ leaves }: { leaves: number }): ModuleRow[] {
	const modules = [makeModule("."), makeModule("src"), makeModule("lib"), makeModule("lib/one"), makeModule("src/m0/inner")];
	for (let i = 0; i < leaves; i++) modules.push(makeModule(`src/m${i}`));
	return modules;
}

describe("pickInitialCollapsed", () => {
	it("collapses every folder with children, the root included, however small the tree", () => {
		const modules = makeLarge({ leaves: 3 });
		const collapsed = pickInitialCollapsed({ modules, current: null });
		expect([...collapsed].sort()).toEqual([".", "lib", "src", "src/m0"]);
	});

	it("collapses the same folders in a 44-module tree", () => {
		const modules = makeLarge({ leaves: 39 });
		expect(modules).toHaveLength(44);
		expect([...pickInitialCollapsed({ modules, current: null })].sort()).toEqual([".", "lib", "src", "src/m0"]);
	});

	it("leaves a leaf-only tree with nothing collapsed", () => {
		expect(pickInitialCollapsed({ modules: [makeModule("src")], current: null }).size).toBe(0);
	});

	it("starts fully collapsed even around the current module", () => {
		const modules = makeLarge({ leaves: 3 });
		const collapsed = pickInitialCollapsed({ modules, current: "src/m0/inner" });
		expect([...collapsed].sort()).toEqual([".", "lib", "src", "src/m0"]);
	});

	describe("around proposed specs", () => {
		const open = (modules: ModuleRow[]) => [...pickInitialCollapsed({ modules, current: null })].sort();

		it("opens exactly the ancestors of one nested proposal and no sibling", () => {
			const modules = [
				makeModule("."),
				makeModule("src"),
				makeModule("src/a"),
				makeModule("src/a/deep", "proposed"),
				makeModule("src/b"),
				makeModule("src/b/x"),
				makeModule("lib"),
				makeModule("lib/one"),
			];
			expect(open(modules)).toEqual(["lib", "src/b"]);
		});

		it("opens a proposed parent that has proposed children", () => {
			const modules = [makeModule("."), makeModule("src", "proposed"), makeModule("src/a", "proposed"), makeModule("src/b")];
			expect(open(modules)).toEqual([]);
		});

		it("opens only the root for a proposed leaf at the top", () => {
			const modules = [makeModule("."), makeModule("src"), makeModule("src/a"), makeModule("top", "proposed")];
			expect(open(modules)).toEqual(["src"]);
		});

		it("opens nothing below a proposed root alone", () => {
			const modules = [makeModule(".", "proposed"), makeModule("src"), makeModule("src/a")];
			expect(open(modules)).toEqual([".", "src"]);
		});

		it("keeps a folder that only shares a name prefix closed", () => {
			const modules = [makeModule("."), makeModule("src"), makeModule("src/a"), makeModule("srcx"), makeModule("srcx/b", "proposed")];
			expect(open(modules)).toEqual(["src"]);
		});

		it.each(["approved", "unreadable"] as const)("opens nothing for a %s spec", (approval) => {
			const modules = [makeModule("."), makeModule("src"), makeModule("src/a", approval)];
			expect(open(modules)).toEqual([".", "src"]);
		});
	});
});
