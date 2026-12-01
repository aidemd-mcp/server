import { describe, it, expect } from "vitest";
import brainContract from "@/service/brainContract/index.js";
import { parseBrainAideFromString } from "@/service/parseBrainAide/index.js";
import type { BrainSectionMarker } from "@/types/index.js";
import obsidianBrainAideTemplate from "../obsidianBrainAideTemplate/index.js";
import fingerprintSection from "../fingerprintSection/index.js";
import outdatedTemplateSections from "./index.js";

/** Brief #35: the current template's fingerprint for every contract marker (the derived-roadmap text). */
const CURRENT_FINGERPRINTS: Record<BrainSectionMarker, string> = {
	orientation: "e1e128ce621c715b61ec80f78f323d57bf8e563d85ef35fabceac6656d787e6c",
	config: "7e4c31a238b5073e874b8b5c8950488519ab6e8f68964740d119818727330ad1",
	"playbook-index": "078d3c940dac5d2f7766de53eab609c3873c67def757c7fec345418cffff6c75",
	"study-playbook": "884ac5fa4ab21bb9e6ab221eee6f0bf6f01d81da40d7e4c51315e62e2948c7d9",
	"update-playbook": "06d4b538fb870eec652fec875b62856b1cee6bab0056f635d9525a69f4ac60b3",
	"research-index": "6162c299a13af5fc55d9ec96a97f9051df3865e652f9085cdd1c5bf2d70da3c0",
	"kanban-index": "3bda6a7e58f93001d1ae8909a308ec8c739abb5d4118893bfac63b1bffd3c3c5",
	"kanban-create": "165f9c03b395ae7cd5b9e9941655430b410ef65337eb5829bc35813f5350a44a",
	"kanban-work": "3940e0eeebe77e49dec49671d4057142d247b3719693648e82618c711b53e930",
	"kanban-manage": "a318b5f0de942777e80c476e9207dce148726470ed448beabb48e9f7d60a1eb3",
	"kanban-move": "4cec2e9326572ef91c012019ea7bf8762273c7940906e703759044e9568446c3",
	"kanban-complete": "6c783aa8a8de3b0362f88638873a637cf6252a475a1bdfabf5ab4725722f9694",
	"kanban-stash": "38354a5ec0f1264aa8fe8b82a6a5b78f7ac3779b79e29ba38a6745f5d3e91dca",
	"kanban-review": "c531a55e6a768ac7e176045e6c012669811a5b0f6e117bd70daf47e315c7f978",
	"kanban-plan-sprint": "2ce55648e3e5b73c2a15ce7e2f757cf929317371c773980fca19d96bf55c678c",
	"kanban-start-sprint": "32c2b7155b23e0061d0489ceed0502f9cb3af2b7d96fc601080ca1a82b69dc8a",
	"kanban-close-sprint": "b593eb2548d978fd6c6a264bb8db449f76db535b382e166e40cf9751d02f678a",
	"kanban-epic": "45ed8e8e421a3e5e378486866697047a46b05cec02ce6b7aeea3dfe24f6d0d68",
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
