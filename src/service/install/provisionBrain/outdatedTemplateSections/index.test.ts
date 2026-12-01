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
	"kanban-index": "1be2493048f72edb8ab31ffde236c7fbcf66495701d9791c793309559ebbb66d",
	"kanban-create": "da2c190ea8a2f6e27431759ed9b44ab3112b45f01ad92f58c8db1b3754891979",
	"kanban-work": "7226b4e6c5d70c4fa3cc8e8ea2e8c6ab710c0323a1512e6965ae183de1abcb98",
	"kanban-manage": "34540257e0a34f67a2db296458046d5c7806c66da20bfce82f58dc98536643db",
	"kanban-move": "4970dc1b8b848daf7e81ca206c43f8181234fe7f99b50ba7358a840eb86fa1dc",
	"kanban-complete": "6e4e53205ed786c752712f7182d2df1afea73cd3eb7d55e51d62b04957ffcf22",
	"kanban-stash": "38354a5ec0f1264aa8fe8b82a6a5b78f7ac3779b79e29ba38a6745f5d3e91dca",
	"kanban-review": "c531a55e6a768ac7e176045e6c012669811a5b0f6e117bd70daf47e315c7f978",
	"kanban-plan-sprint": "1bbf39c6647107dec233e1b8e718ff9557db1cc4d6d52c4a62f7fb6e45500300",
	"kanban-start-sprint": "ba5447ea7c817699c5c49bc7000f8252bc8b5c0a2532ef867427996c2d0e035f",
	"kanban-close-sprint": "68151afff1e4836bbf293f4f36643ab699460ae6ff2287f4736d5042eccf2514",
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
