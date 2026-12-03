import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { readdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import aidePackage from "@/service/install/shared/aidePackage/index.js";

// The entry runs at import time, so every test sets argv, resets the module
// registry and imports it fresh. The flags flip when a factory is evaluated.
const { mockRunCli, mockStartServer, loaded } = vi.hoisted(() => ({
	mockRunCli: vi.fn(),
	mockStartServer: vi.fn(async () => {}),
	loaded: { startServer: false, sdk: false },
}));

vi.mock("@/cli/index.js", () => ({ default: mockRunCli }));
vi.mock("./startServer/index.js", () => {
	loaded.startServer = true;
	return { default: mockStartServer };
});
vi.mock("@modelcontextprotocol/sdk/server/index.js", () => {
	loaded.sdk = true;
	return { Server: vi.fn() };
});

const originalArgv = process.argv;

beforeEach(() => {
	loaded.startServer = false;
	loaded.sdk = false;
	vi.resetModules();
});

afterEach(() => {
	process.argv = originalArgv;
	vi.clearAllMocks();
});

async function runEntry(args: string[], handled: boolean): Promise<void> {
	process.argv = ["node", "dist/index.js", ...args];
	mockRunCli.mockResolvedValue(handled);
	await import("./index.js");
}

describe("entry routing", () => {
	it.each([["init"], ["sync"], ["view", "--port", "41234"]])(
		"hands `%s` to runCli with argv.slice(2) and never loads startServer or the SDK",
		async (...args) => {
			await runEntry(args, true);

			expect(mockRunCli).toHaveBeenCalledWith(args);
			expect(loaded.startServer).toBe(false);
			expect(loaded.sdk).toBe(false);
			expect(mockStartServer).not.toHaveBeenCalled();
		},
	);

	it.each([[[]], [["--root", "/some/path"]]])(
		"starts the server once when runCli returns false for argv %j",
		async (args) => {
			await runEntry(args, false);

			expect(mockRunCli).toHaveBeenCalledWith(args);
			expect(mockStartServer).toHaveBeenCalledTimes(1);
		},
	);
});

describe("remediation names the project's own launcher", () => {
	const packageNames = [aidePackage.name, ...aidePackage.formerNames];
	const LATEST_LAUNCHERS = packageNames.map((name) => `${name}@latest`);
	const escapeRegExp = (text: string) => text.replace(/[.*+?^${}()|[\]\\\/]/g, "\\$&");
	const NPX_ONLY_REMEDIATION = new RegExp(
		`run \`npx (${packageNames.map(escapeRegExp).join("|")})@latest (sync|init)\``,
		"i",
	);
	const srcRoot = dirname(fileURLToPath(import.meta.url));

	function findOffendingLines(): string[] {
		const files = (readdirSync(srcRoot, { recursive: true }) as string[])
			.filter((rel) => rel.endsWith(".ts") && !rel.endsWith(".test.ts"));
		const offenders: string[] = [];
		for (const rel of files) {
			const lines = readFileSync(join(srcRoot, rel), "utf-8").split(/\r?\n/);
			lines.forEach((line, index) => {
				const trimmed = line.trimStart();
				if (trimmed.startsWith("//") || trimmed.startsWith("*") || trimmed.startsWith("/*")) return;
				if (LATEST_LAUNCHERS.some((launcher) => line.includes(launcher))) offenders.push(`${rel}:${index + 1}`);
			});
		}
		return offenders;
	}

	// Walks every source file of the package, which takes longer than the 5 s default while other suites load the machine.
	it("has no non-test, non-comment source line that mentions an npx @latest launcher of the package", () => {
		expect(findOffendingLines()).toEqual([]);
	}, 20_000);

	it.each(["@aidemd-mcp/aidemd-mcp", "@aidemd-mcp/aidemd", "@aidemd-mcp/server"])(
		"the guard substring matches a bare usage line for %s",
		(name) => {
			expect(LATEST_LAUNCHERS.some((launcher) => `Usage: npx ${name}@latest sync`.includes(launcher))).toBe(true);
		},
	);

	it.each(["@aidemd-mcp/aidemd-mcp", "@aidemd-mcp/aidemd", "@aidemd-mcp/server"])(
		"the guard regex matches the hardcoded remediation literal for %s",
		(name) => {
			expect(NPX_ONLY_REMEDIATION.test(`Run \`npx ${name}@latest init\` to scaffold it`)).toBe(true);
		},
	);
});
