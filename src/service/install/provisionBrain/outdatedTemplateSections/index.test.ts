import { describe, it, expect } from "vitest";
import brainContract from "@/service/brainContract/index.js";
import { parseBrainAideFromString } from "@/service/parseBrainAide/index.js";
import type { BrainSectionMarker } from "@/types/index.js";
import obsidianBrainAideTemplate from "../obsidianBrainAideTemplate/index.js";
import fingerprintSection from "../fingerprintSection/index.js";
import outdatedTemplateSections from "./index.js";

/** Brief #35: the current template's fingerprint for every contract marker (the sprint-layout text). */
const CURRENT_FINGERPRINTS: Record<BrainSectionMarker, string> = {
orientation: "d46b2ff4fe088218782f2874875d4c9ac42f3614c6529659833d0a73efbd8f17",
	config: "7e4c31a238b5073e874b8b5c8950488519ab6e8f68964740d119818727330ad1",
	"playbook-index": "078d3c940dac5d2f7766de53eab609c3873c67def757c7fec345418cffff6c75",
	"study-playbook": "884ac5fa4ab21bb9e6ab221eee6f0bf6f01d81da40d7e4c51315e62e2948c7d9",
	"update-playbook": "06d4b538fb870eec652fec875b62856b1cee6bab0056f635d9525a69f4ac60b3",
	"research-index": "6162c299a13af5fc55d9ec96a97f9051df3865e652f9085cdd1c5bf2d70da3c0",
	"kanban-index": "a31c42e7dfabcee4bf20e27c73e679e977ef1656623ef73efd9796c920506bc9",
	"kanban-create": "31e545062d3f9d28fa5a237240fcf66e2ffbc55acf5d712a122adfa2db7d2fc0",
	"kanban-work": "38321bdba2b9d657661e27f3a2ef2daa00afc1ba99abd419a641867942834c28",
	"kanban-manage": "45148fe9d64e2163f0f1c13a5701fd5baba212ccd4a5c87aa4cdd92de5ce3f71",
	"kanban-move": "1e65668d546aa5566b6c095a5c9929cd4ec925f7b6595a838507d921341bdbaf",
	"kanban-complete": "181e9f04767801b8843a5a3cc69d9122be1a7ce16162c84a374d2e53c83bb1ab",
	"kanban-stash": "38354a5ec0f1264aa8fe8b82a6a5b78f7ac3779b79e29ba38a6745f5d3e91dca",
	"kanban-review": "c531a55e6a768ac7e176045e6c012669811a5b0f6e117bd70daf47e315c7f978",
	"kanban-plan-sprint": "e1d13fa90bb71b94804da7df8798bd9f16e88370b2d867f9a0bf96c8ad17e819",
	"kanban-start-sprint": "44afca7f48f9ae119762526d18ad66e32b32941e0c2849d2923f68405e15dbe0",
	"kanban-close-sprint": "b99a0376eced6775e426a4b4bebc86a0223048a7e675172de87a79a7910eca89",
	"kanban-rank": "8148a9ae6ccb35930a90538561f2b3b5cea9d5dec9b84f17e91b74a1d94af1fd",
	"kanban-epic": "42823867732d5b8e87f811b2267575be2c2240bf3b49b582d391b95a90d58793",
};

const parsed = parseBrainAideFromString(obsidianBrainAideTemplate());
if (parsed.kind !== "ok") {
	throw new Error(`Bundled template did not parse: ${parsed.kind}`);
}
const templateSections = parsed;

const markers = brainContract.map((entry) => entry.marker);
const recorded = Object.entries(outdatedTemplateSections) as [
	BrainSectionMarker,
	readonly { fingerprint: string; seenIn: string }[],
][];

describe("outdatedTemplateSections", () => {
	it("is keyed only by brainContract markers", () => {
		for (const [marker] of recorded) {
			expect(markers).toContain(marker);
		}
	});

	it("records 64-char lowercase hex fingerprints with a seenIn label, unique within a marker", () => {
		for (const [marker, versions] of recorded) {
			const fingerprints = versions.map((v) => v.fingerprint);
			for (const version of versions) {
				expect(version.fingerprint, marker).toMatch(/^[0-9a-f]{64}$/);
				expect(version.seenIn.length, marker).toBeGreaterThan(0);
			}
			expect(new Set(fingerprints).size, marker).toBe(fingerprints.length);
		}
	});

	it("never records the current template's own fingerprint", () => {
		for (const entry of brainContract) {
			const current = fingerprintSection(templateSections[entry.field]);
			const listed = (outdatedTemplateSections[entry.marker] ?? []).map((v) => v.fingerprint);
			expect(listed, entry.marker).not.toContain(current);
		}
	});

	it.each(markers)("pins the current template fingerprint of section %s", (marker) => {
		const entry = brainContract.find((e) => e.marker === marker)!;
		const actual = fingerprintSection(templateSections[entry.field]);
		expect(
			actual,
			`Template section "${marker}" changed: append its previous fingerprint to outdatedTemplateSections, then update this pin.`,
		).toBe(CURRENT_FINGERPRINTS[marker]);
	});
});
