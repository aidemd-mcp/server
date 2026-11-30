import { describe, it, expect } from "vitest";
import brainContract from "@/service/brainContract/index.js";
import parseBundledTemplate from "@/service/install/provisionBrain/parseBundledTemplate/index.js";
import kanbanIndexOldest from "@/service/install/provisionBrain/classifySeedNote/__fixtures__/kanbanIndexOldest/index.js";
import previewSeedNote from "./index.js";

const kanbanIndex = brainContract.find((entry) => entry.marker === "kanban-index");
if (!kanbanIndex || kanbanIndex.role !== "seed") throw new Error("kanban-index is not a seed entry");

/** The bundled kanban-index seed, read from the template at test time. */
const currentSeed = parseBundledTemplate()[kanbanIndex.field];

/** The current seed with one sentence changed, so it matches no bundled version. */
const customizedSeed = currentSeed.replace(/\. /, " (edited by the user). ");

describe("previewSeedNote", () => {
	it("calls the current seed seed-current and names its seed path", () => {
		const result = previewSeedNote({ target: "kanban-index", seedText: currentSeed });
		expect(result).toEqual({
			outcome: "seed-current",
			target: "kanban-index",
			instructions: `This note already matches the bundled seed for \`${kanbanIndex.seedPath}\`. Nothing to change.`,
		});
	});

	it("calls a known older version seed-change with the sent text as before and the bundled seed as after", () => {
		const result = previewSeedNote({ target: "kanban-index", seedText: kanbanIndexOldest });
		if (result.outcome !== "seed-change") throw new Error(`expected seed-change, got: ${JSON.stringify(result)}`);
		expect(result.target).toBe("kanban-index");
		expect(result.before).toBe(kanbanIndexOldest);
		expect(result.after.startsWith("---")).toBe(true);
		expect(result.after.endsWith("\n")).toBe(false);
		expect(result.after).toBe(currentSeed.trim());
		expect(result.instructions).toBe(
			`This note is an older version of the bundled seed for \`${kanbanIndex.seedPath}\`. Show the user \`before\` and \`after\` and ask. Only on their yes, overwrite the note at \`${kanbanIndex.seedPath}\` with \`after\` through the brain's write tool, passing its leading \`---\` block as the note's frontmatter and the rest as its content. On no, leave the note as it is.`,
		);
	});

	it("calls the user's own text seed-customized and never offers an overwrite", () => {
		const result = previewSeedNote({ target: "kanban-index", seedText: customizedSeed });
		expect(result).toEqual({
			outcome: "seed-customized",
			target: "kanban-index",
			instructions: `This note matches no bundled version of the seed for \`${kanbanIndex.seedPath}\`, so it is the user's own text. Never offer to overwrite it.`,
		});
	});

	it("keeps before byte-identical to the input, CRLF included", () => {
		const seedText = kanbanIndexOldest.replace(/\n/g, "\r\n");
		const result = previewSeedNote({ target: "kanban-index", seedText });
		if (result.outcome !== "seed-change") throw new Error(`expected seed-change, got: ${JSON.stringify(result)}`);
		expect(result.before).toBe(seedText);
	});
});
