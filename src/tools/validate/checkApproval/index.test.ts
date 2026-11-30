import { describe, it, expect } from "vitest";
import checkApproval from "./index.js";

const spec = (frontmatter: string) => `---\n${frontmatter}\n---\nbody`;
const MISSING = "Missing approval field in frontmatter (it reads as approved until one is recorded)";

describe("checkApproval", () => {
	it.each([
		{ name: "proposed", fileName: ".aide", content: spec("approval: proposed"), expected: null },
		{ name: "approved", fileName: "intent.aide", content: spec("approval: approved"), expected: null },
		{ name: "quoted value", fileName: ".aide", content: spec('approval: "approved"'), expected: null },
		{
			name: "missing",
			fileName: ".aide",
			content: spec("description: x\nalignment: unreviewed"),
			expected: { kind: "missing-approval", message: MISSING },
		},
		{
			name: "no frontmatter",
			fileName: ".aide",
			content: "Intent only",
			expected: { kind: "missing-approval", message: MISSING },
		},
		{
			name: "value outside the list",
			fileName: ".aide",
			content: spec("approval: pending"),
			expected: { kind: "invalid-approval", message: 'approval value "pending" is not one of proposed, approved' },
		},
		{
			name: "empty value",
			fileName: ".aide",
			content: spec("approval:"),
			expected: { kind: "invalid-approval", message: 'approval value "" is not one of proposed, approved' },
		},
		{
			name: "YAML list block",
			fileName: ".aide",
			content: spec("approval:\n  - approved"),
			expected: { kind: "invalid-approval", message: 'approval value "" is not one of proposed, approved' },
		},
		{ name: "plan", fileName: "plan.aide", content: spec("status: proposed"), expected: null },
		{ name: "todo", fileName: "todo.aide", content: spec("description: x"), expected: null },
		{ name: "brief", fileName: "brief.aide", content: spec("description: x"), expected: null },
		{ name: "research", fileName: "research.aide", content: spec("description: x"), expected: null },
		{ name: "session", fileName: "session.aide", content: spec("description: x"), expected: null },
		{ name: "brain config", fileName: "brain.aide", content: spec("description: x"), expected: null },
	])("$name", ({ fileName, content, expected }) => {
		const warning = checkApproval({ fileName, content, relativePath: "src/a/" + fileName });

		if (expected === null) return expect(warning).toBeNull();
		expect(warning).toEqual({ ...expected, path: "src/a/" + fileName });
	});

	it("reports an unclosed frontmatter block as unreadable", () => {
		const warning = checkApproval({
			fileName: ".aide",
			content: "---\napproval: approved\nno closing fence",
			relativePath: "src/a/.aide",
		});

		expect(warning?.kind).toBe("invalid-approval");
		expect(warning?.path).toBe("src/a/.aide");
		expect(warning?.message).toMatch(/^approval cannot be read \(.+\)$/);
	});

	it("reports bad YAML as unreadable", () => {
		const warning = checkApproval({
			fileName: ".aide",
			content: "---\napproval: [unclosed\n---\nbody",
			relativePath: "src/a/.aide",
		});

		expect(warning?.kind).toBe("invalid-approval");
		expect(warning?.message).toMatch(/^approval cannot be read \(.+\)$/s);
	});
});
