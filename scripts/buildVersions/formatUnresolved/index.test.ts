import { describe, expect, it } from "vitest";
import formatUnresolved from "./index.js";

describe("formatUnresolved", () => {
	it("names the count and every artifact's slug, repo path and reason", () => {
		const message = formatUnresolved([
			{
				slug: "skills/aide-x",
				repoPath: ".claude/skills/aide-x/SKILL.md",
				reason: "no commit history",
			},
			{
				slug: "extensions/y",
				repoPath: "extensions/y.vsix",
				reason: "the file does not exist at that path",
			},
		]);

		expect(message).toContain("2 artifact(s)");
		expect(message).toContain(
			"skills/aide-x (.claude/skills/aide-x/SKILL.md): no commit history",
		);
		expect(message).toContain(
			"extensions/y (extensions/y.vsix): the file does not exist at that path",
		);
	});
});
