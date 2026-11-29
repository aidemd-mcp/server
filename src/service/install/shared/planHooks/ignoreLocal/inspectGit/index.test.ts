import { describe, it, expect, vi, beforeEach } from "vitest";

type Outcome = { stdout: string } | { error: Error & { code?: unknown } };

const state = vi.hoisted(() => ({
	calls: [] as { args: string[]; options: unknown }[],
	outcomes: {} as Record<string, Outcome>,
}));

vi.mock("node:child_process", async () => {
	const { promisify } = await import("node:util");
	// Mirrors the real execFile's custom promisify shape: resolves { stdout, stderr }.
	const execFile = Object.assign(() => undefined, {
		[promisify.custom]: async (_file: string, args: string[], options: unknown) => {
			state.calls.push({ args, options });
			const outcome = state.outcomes[args[0]];
			if (outcome === undefined) throw new Error("outcome not configured");
			if ("error" in outcome) throw outcome.error;
			return { stdout: outcome.stdout, stderr: "" };
		},
	});
	return { execFile };
});

import inspectGit from "./index.js";

const PATH = ".claude/settings.local.json";

function failure(code: unknown): { error: Error & { code?: unknown } } {
	return { error: Object.assign(new Error("git failed"), { code }) };
}

beforeEach(() => {
	state.calls = [];
	state.outcomes = {};
});

describe("inspectGit", () => {
	it("reports tracked when ls-files prints the path", async () => {
		state.outcomes["ls-files"] = { stdout: `${PATH}\n` };

		await expect(inspectGit({ projectRoot: "/p", path: PATH })).resolves.toEqual({ tracked: true });
	});

	it("reports untracked when ls-files prints nothing", async () => {
		state.outcomes["ls-files"] = { stdout: "\n" };

		await expect(inspectGit({ projectRoot: "/p", path: PATH })).resolves.toEqual({ tracked: false });
	});

	it("runs one git command without a shell, in the project root, with a 5-second timeout", async () => {
		state.outcomes["ls-files"] = { stdout: "" };

		await inspectGit({ projectRoot: "/p", path: PATH });

		expect(state.calls).toEqual([{ args: ["ls-files", "--", PATH], options: { cwd: "/p", timeout: 5000 } }]);
	});

	it.each([
		["outside a work tree (exit 128)", 128],
		["when git is missing (ENOENT)", "ENOENT"],
		["when git times out (null code)", null],
	])("resolves null %s", async (_label, code) => {
		state.outcomes["ls-files"] = failure(code);

		await expect(inspectGit({ projectRoot: "/p", path: PATH })).resolves.toBeNull();
	});
});
