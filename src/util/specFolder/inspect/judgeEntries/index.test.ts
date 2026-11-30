import { describe, it, expect } from "vitest";
import type { SubtreeEntry } from "@/util/listSubtree/index.js";
import judgeEntries from "./index.js";

function file(rel: string): SubtreeEntry {
	return { rel, abs: `/x/${rel}`, kind: "file" };
}

function folder(rel: string): SubtreeEntry {
	return { rel, abs: `/x/${rel}`, kind: "folder" };
}

describe("judgeEntries", () => {
	it("returns nothing for an empty listing", () => {
		expect(judgeEntries({ entries: [] })).toEqual({ blockers: [], specs: [] });
	});

	it("takes .aide and intent.aide at any depth as specs, and a clean folder blocks nothing", () => {
		const entries = [file(".aide"), folder("child"), file("child/intent.aide"), folder("empty")];
		const { blockers, specs } = judgeEntries({ entries });
		expect(blockers).toEqual([]);
		expect(specs.map((spec) => spec.rel)).toEqual([".aide", "child/intent.aide"]);
	});

	it.each([
		["plan.aide", "plan"],
		["brief.aide", "brief"],
		["todo.aide", "todo"],
	])("names %s as %s", (name, why) => {
		expect(judgeEntries({ entries: [file(`a/${name}`)] }).blockers).toEqual([{ path: `a/${name}`, why }]);
	});

	it.each(["PLAN.AIDE", "readme.aide", "research.aide", "session.aide", ".gitkeep", "empty", "index.ts", "README.md", "INTENT.AIDE", ".AIDE"])(
		"treats the exact-name rule: %s is not-a-spec",
		(name) => {
			const { blockers, specs } = judgeEntries({ entries: [file(name)] });
			expect(specs).toEqual([]);
			expect(blockers).toEqual([{ path: name, why: "not-a-spec" }]);
		},
	);

	it("reports links, unreadable and untyped entries", () => {
		const entries: SubtreeEntry[] = [
			{ rel: "l", abs: "/x/l", kind: "link" },
			{ rel: "u", abs: "/x/u", kind: "unreadable", error: "denied" },
			{ rel: "o", abs: "/x/o", kind: "other" },
		];
		expect(judgeEntries({ entries }).blockers).toEqual([
			{ path: "l", why: "link" },
			{ path: "u", why: "unreadable" },
			{ path: "o", why: "unknown-type" },
		]);
	});

	it("reports the single unreadable entry of an unreadable dir", () => {
		const entries: SubtreeEntry[] = [{ rel: ".", abs: "/x", kind: "unreadable", error: "gone" }];
		expect(judgeEntries({ entries }).blockers).toEqual([{ path: ".", why: "unreadable" }]);
	});

	it("names hidden folders", () => {
		expect(judgeEntries({ entries: [folder("a/.cache")] }).blockers).toEqual([
			{ path: "a/.cache", why: "hidden-folder" },
		]);
	});

	it.each(["node_modules", "Node_Modules", "DIST", "build", ".next", "__pycache__", "Coverage"])(
		"names %s as a build or dependency entry whether folder or file",
		(name) => {
			const asFolder = judgeEntries({ entries: [folder(`a/${name}`)] }).blockers;
			const asFile = judgeEntries({ entries: [file(`a/${name}`)] }).blockers;
			expect(asFolder).toHaveLength(1);
			expect(asFolder[0]?.why).toBe(name.startsWith(".") ? "hidden-folder" : "build-or-dependency");
			expect(asFile).toEqual([{ path: `a/${name}`, why: "build-or-dependency" }]);
		},
	);

	it("marks a .git file as a nested repository", () => {
		expect(judgeEntries({ entries: [file("pkg/.git")] }).blockers).toEqual([
			{ path: "pkg/.git", why: "build-or-dependency" },
		]);
	});

	it("repeats nothing below a blocked folder, and keeps judging its siblings", () => {
		const entries = [
			folder("a"),
			folder("a/node_modules"),
			file("a/node_modules/pkg/plan.aide"),
			folder("a/node_modules/pkg"),
			file("a/.aide"),
			file("a/notes.md"),
			folder("a/.hidden"),
			file("a/.hidden/.aide"),
			file("b/.aide"),
		];
		const { blockers, specs } = judgeEntries({ entries });
		expect(blockers).toEqual([
			{ path: "a/node_modules", why: "build-or-dependency" },
			{ path: "a/notes.md", why: "not-a-spec" },
			{ path: "a/.hidden", why: "hidden-folder" },
		]);
		expect(specs.map((spec) => spec.rel)).toEqual(["a/.aide", "b/.aide"]);
	});

	it("does not mistake a sibling sharing a blocked folder's prefix for a child", () => {
		const entries = [folder("dist"), file("dist.aide"), file("dist2/.aide")];
		const { blockers, specs } = judgeEntries({ entries });
		expect(blockers).toEqual([
			{ path: "dist", why: "build-or-dependency" },
			{ path: "dist.aide", why: "not-a-spec" },
		]);
		expect(specs.map((spec) => spec.rel)).toEqual(["dist2/.aide"]);
	});

	it("keeps listing order across blockers", () => {
		const entries = [file("z.md"), file("a/plan.aide"), folder("m/.x")];
		expect(judgeEntries({ entries }).blockers.map((blocker) => blocker.path)).toEqual(["z.md", "a/plan.aide", "m/.x"]);
	});
});
