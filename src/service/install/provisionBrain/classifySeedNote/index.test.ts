import { describe, it, expect } from "vitest";
import brainContract from "@/service/brainContract/index.js";
import type { SeedSectionMarker } from "@/types/index.js";
import parseBundledTemplate from "../parseBundledTemplate/index.js";
import classifySeedNote from "./index.js";
import kanbanIndexOldest from "./__fixtures__/kanbanIndexOldest/index.js";
import kanbanIndexPreSprint from "./__fixtures__/kanbanIndexPreSprint/index.js";

const seedEntries = brainContract.filter((entry) => entry.role === "seed");
const seedMarkers: SeedSectionMarker[] = seedEntries.map((entry) => entry.marker);
const bundled = parseBundledTemplate();

/** The bundled seed text of a marker, read from the template at test time. */
function currentSeed(marker: SeedSectionMarker): string {
	const entry = seedEntries.find((candidate) => candidate.marker === marker);
	if (!entry) throw new Error(`No seed entry for ${marker}`);
	return bundled[entry.field];
}

/** The seed text with its leading `---` frontmatter block removed. */
function bodyOf(seed: string): string {
	return seed.replace(/^\s*---\n[\s\S]*?\n---\n/, "");
}

/** The seed with its first sentence break changed, so exactly one sentence differs. */
function withOneSentenceChanged(seed: string): string {
	const changed = seed.replace(/\. /, " (edited by the user). ");
	if (changed === seed) throw new Error("Seed has no sentence to change");
	return changed;
}

describe("classifySeedNote", () => {
	it.each(seedMarkers)("calls the current %s seed current, with its frontmatter", (marker) => {
		expect(classifySeedNote({ marker, text: currentSeed(marker) })).toBe("current");
	});

	it.each(seedMarkers)("calls the current %s seed current, without its frontmatter", (marker) => {
		expect(classifySeedNote({ marker, text: bodyOf(currentSeed(marker)) })).toBe("current");
	});

	it.each(seedMarkers)("calls the current %s seed current with CRLF line endings", (marker) => {
		const text = currentSeed(marker).replace(/\n/g, "\r\n");
		expect(classifySeedNote({ marker, text })).toBe("current");
	});

	it("calls the oldest recovered kanban index outdated", () => {
		expect(classifySeedNote({ marker: "kanban-index", text: kanbanIndexOldest })).toBe("outdated");
	});

	it("calls the oldest recovered kanban index outdated without its frontmatter and with CRLF", () => {
		const text = bodyOf(kanbanIndexOldest).replace(/\n/g, "\r\n");
		expect(classifySeedNote({ marker: "kanban-index", text })).toBe("outdated");
	});

	it("calls the kanban index of v0.21.1 (before the sprint layout) outdated, with or without its frontmatter and with CRLF", () => {
		expect(classifySeedNote({ marker: "kanban-index", text: kanbanIndexPreSprint })).toBe("outdated");
		expect(classifySeedNote({ marker: "kanban-index", text: bodyOf(kanbanIndexPreSprint) })).toBe("outdated");
		const crlf = kanbanIndexPreSprint.replace(/\n/g, "\r\n");
		expect(classifySeedNote({ marker: "kanban-index", text: crlf })).toBe("outdated");
	});

	it("does not call an old kanban index outdated for another marker", () => {
		expect(classifySeedNote({ marker: "kanban-create", text: kanbanIndexOldest })).toBe("customized");
	});

	it.each(seedMarkers)("calls the current %s seed with one sentence changed customized", (marker) => {
		expect(classifySeedNote({ marker, text: withOneSentenceChanged(currentSeed(marker)) })).toBe("customized");
	});

	it("calls text the user wrote from scratch customized", () => {
		expect(classifySeedNote({ marker: "kanban-index", text: "# My board\n\nOur own rules.\n" })).toBe("customized");
	});

	it("calls empty text customized", () => {
		expect(classifySeedNote({ marker: "kanban-index", text: "" })).toBe("customized");
	});

	it.each(["playbook-index", "study-playbook", "update-playbook", "research-index"] as const)(
		"answers only current or customized for %s, which has no recorded older versions",
		(marker) => {
			expect(classifySeedNote({ marker, text: currentSeed(marker) })).toBe("current");
			expect(classifySeedNote({ marker, text: kanbanIndexOldest })).toBe("customized");
		},
	);
});
