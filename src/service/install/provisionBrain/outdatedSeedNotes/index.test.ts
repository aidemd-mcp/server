import { describe, it, expect } from "vitest";
import brainContract from "@/service/brainContract/index.js";
import type { OutdatedSectionVersion, SeedSectionMarker } from "@/types/index.js";
import fingerprintSection from "../fingerprintSection/index.js";
import splitSeedFrontmatter from "../classifySeedNote/splitSeedFrontmatter/index.js";
import parseBundledTemplate from "../parseBundledTemplate/index.js";
import outdatedSeedNotes from "./index.js";

const kanbanSeedEntries = brainContract.filter((entry) => entry.role === "seed" && entry.marker.startsWith("kanban-"));
const bundled = parseBundledTemplate();
const recorded = Object.entries(outdatedSeedNotes) as [SeedSectionMarker, readonly OutdatedSectionVersion[]][];

describe("outdatedSeedNotes", () => {
	it("is keyed only by kanban seed markers of the contract", () => {
		const allowed = kanbanSeedEntries.map((entry) => entry.marker) as string[];
		for (const [marker] of recorded) expect(allowed).toContain(marker);
	});

	it("records at least one older version for the kanban index", () => {
		expect(outdatedSeedNotes["kanban-index"]?.length ?? 0).toBeGreaterThan(0);
	});

	it.each(recorded)("%s: every fingerprint is 64 lowercase hex characters with a seenIn label", (_marker, versions) => {
		for (const version of versions) {
			expect(version.fingerprint).toMatch(/^[0-9a-f]{64}$/);
			expect(version.seenIn.length).toBeGreaterThan(0);
		}
	});

	it.each(recorded)("%s: fingerprints are unique", (_marker, versions) => {
		const fingerprints = versions.map((version) => version.fingerprint);
		expect(new Set(fingerprints).size).toBe(fingerprints.length);
	});

	it.each(recorded)("%s: no recorded fingerprint is the current seed's body", (marker, versions) => {
		const entry = kanbanSeedEntries.find((candidate) => candidate.marker === marker);
		if (!entry) throw new Error(`No kanban seed entry for ${marker}`);
		const current = fingerprintSection(splitSeedFrontmatter(bundled[entry.field]));
		expect(versions.map((version) => version.fingerprint)).not.toContain(current);
	});
});
