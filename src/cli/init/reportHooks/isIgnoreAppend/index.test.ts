import path from "node:path";
import { describe, it, expect } from "vitest";
import type { InitStep } from "@/types/index.js";
import isIgnoreAppend from "./index.js";

const ROOT = path.join(path.sep, "proj");

function makeStep(status: InitStep["status"], ...segments: string[]): InitStep {
	return { name: "step", category: "hooks", status, filePath: path.join(ROOT, ...segments) };
}

describe("isIgnoreAppend", () => {
	it("is true for a .gitignore would-overwrite", () => {
		expect(isIgnoreAppend(makeStep("would-overwrite", ".gitignore"))).toBe(true);
	});

	it("is false for a .gitignore would-create", () => {
		expect(isIgnoreAppend(makeStep("would-create", ".gitignore"))).toBe(false);
	});

	it("is false for a .claude/settings.json would-overwrite", () => {
		expect(isIgnoreAppend(makeStep("would-overwrite", ".claude", "settings.json"))).toBe(false);
	});

	it("is false for a .gitignore that already exists", () => {
		expect(isIgnoreAppend(makeStep("exists", ".gitignore"))).toBe(false);
	});

	it("is true for a nested sub/.gitignore would-overwrite (basename only)", () => {
		expect(isIgnoreAppend(makeStep("would-overwrite", "sub", ".gitignore"))).toBe(true);
	});
});
