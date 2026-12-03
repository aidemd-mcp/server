import { describe, it, expect, vi, beforeEach } from "vitest";
import { join } from "node:path";

vi.mock("@/service/install/wireMcp/index.js", () => ({
	default: vi.fn(),
}));
vi.mock("./installGlobalPackage/index.js", () => ({
	default: vi.fn(),
}));
vi.mock("@/service/install/shared/findFormerPackage/index.js", () => ({
	default: vi.fn(),
}));

import aidePackage from "@/service/install/shared/aidePackage/index.js";
import wireMcp from "@/service/install/wireMcp/index.js";
import installGlobalPackage from "./installGlobalPackage/index.js";
import findFormerPackage from "@/service/install/shared/findFormerPackage/index.js";
import ensureGlobalAide from "./index.js";
import type { InitStep } from "@/types/index.js";

const mockWireMcp = vi.mocked(wireMcp);
const mockInstall = vi.mocked(installGlobalPackage);
const mockFindFormer = vi.mocked(findFormerPackage);

const CWD = "/project";
const NAME = aidePackage.name;
const COMMAND = aidePackage.command;
const INSTALL_COMMAND = aidePackage.installCommand;
const FORMER = aidePackage.formerNames[0];
const FORCE_INSTALL_COMMAND = aidePackage.forceInstallCommand;

function makeStep(overrides: Partial<InitStep> = {}): InitStep {
	return {
		name: "MCP config (aide)",
		status: "would-create",
		category: "mcp",
		filePath: join(CWD, ".mcp.json"),
		globalPackage: { name: NAME, installed: false, installCommand: INSTALL_COMMAND },
		...overrides,
	};
}

beforeEach(() => {
	vi.clearAllMocks();
	mockFindFormer.mockResolvedValue(undefined);
});

describe("ensureGlobalAide", () => {
	it("plans the step against the project's .mcp.json", async () => {
		mockWireMcp.mockResolvedValue(makeStep({ status: "exists" }));

		await ensureGlobalAide(CWD, () => {});

		expect(mockWireMcp).toHaveBeenCalledWith(join(CWD, ".mcp.json"));
	});

	it("an existing aide entry — no install, no write line", async () => {
		mockWireMcp.mockResolvedValue(makeStep({ status: "exists", globalPackage: undefined }));
		const write = vi.fn();

		await ensureGlobalAide(CWD, write);

		expect(mockFindFormer).not.toHaveBeenCalled();
		expect(mockInstall).not.toHaveBeenCalled();
		expect(write).not.toHaveBeenCalled();
	});

	it("a malformed .mcp.json — no install, no write line", async () => {
		mockWireMcp.mockResolvedValue(makeStep({ configMalformed: true }));
		const write = vi.fn();

		await ensureGlobalAide(CWD, write);

		expect(mockFindFormer).not.toHaveBeenCalled();
		expect(mockInstall).not.toHaveBeenCalled();
		expect(write).not.toHaveBeenCalled();
	});

	it("the package already installed — no install, no write line", async () => {
		mockWireMcp.mockResolvedValue(
			makeStep({ globalPackage: { name: NAME, installed: true, installCommand: INSTALL_COMMAND } }),
		);
		const write = vi.fn();

		await ensureGlobalAide(CWD, write);

		expect(mockInstall).not.toHaveBeenCalled();
		expect(write).not.toHaveBeenCalled();
	});

	it("both packages installed — resolves without checking for the former package, installing or writing", async () => {
		mockWireMcp.mockResolvedValue(
			makeStep({ globalPackage: { name: NAME, installed: true, installCommand: INSTALL_COMMAND } }),
		);
		mockFindFormer.mockResolvedValue(FORMER);
		const write = vi.fn();

		await expect(ensureGlobalAide(CWD, write)).resolves.toBeUndefined();

		expect(mockFindFormer).not.toHaveBeenCalled();
		expect(mockInstall).not.toHaveBeenCalled();
		expect(write).not.toHaveBeenCalled();
	});

	it.each([...aidePackage.formerNames])("only %s installed — rejects with the refusal naming it and quoting the force install, no install, no write line", async (former) => {
		mockWireMcp.mockResolvedValue(makeStep());
		mockFindFormer.mockResolvedValue(former);
		const write = vi.fn();

		const rejection = ensureGlobalAide(CWD, write);

		await expect(rejection).rejects.toThrow(
			`You still have ${former} installed globally. It owns the ${COMMAND} command, so npm would refuse to install ${NAME}. Nothing was written. Run \`${FORCE_INSTALL_COMMAND}\` (this keeps ${former} installed, so other projects keep working), then run init again.`,
		);
		await expect(rejection).rejects.not.toThrow("npm uninstall");
		expect(mockInstall).not.toHaveBeenCalled();
		expect(write).not.toHaveBeenCalled();
	});

	it("the package missing — writes one line naming the command, installs once, resolves", async () => {
		mockWireMcp.mockResolvedValue(makeStep());
		mockInstall.mockResolvedValue(true);
		const write = vi.fn();

		await expect(ensureGlobalAide(CWD, write)).resolves.toBeUndefined();

		expect(mockFindFormer).toHaveBeenCalledTimes(1);
		expect(write).toHaveBeenCalledTimes(1);
		expect(write).toHaveBeenCalledWith(`Installing ${NAME} globally: ${INSTALL_COMMAND}`);
		expect(mockInstall).toHaveBeenCalledTimes(1);
		expect(mockInstall).toHaveBeenCalledWith(INSTALL_COMMAND);
		expect(mockFindFormer.mock.invocationCallOrder[0]).toBeLessThan(
			write.mock.invocationCallOrder[0],
		);
	});

	it("the install fails — rejects with the exact message, after the write line", async () => {
		mockWireMcp.mockResolvedValue(makeStep());
		mockInstall.mockResolvedValue(false);
		const write = vi.fn();

		await expect(ensureGlobalAide(CWD, write)).rejects.toThrow(
			`${INSTALL_COMMAND} failed, so ${NAME} is not installed globally. Nothing was written. Fix the install (for example, npm permissions or network) and run init again.`,
		);

		expect(write).toHaveBeenCalledTimes(1);
		expect(write).toHaveBeenCalledWith(`Installing ${NAME} globally: ${INSTALL_COMMAND}`);
	});

	it("the install fails without a former package — the message names no former package", async () => {
		mockWireMcp.mockResolvedValue(makeStep());
		mockFindFormer.mockResolvedValue(undefined);
		mockInstall.mockResolvedValue(false);

		const error = await ensureGlobalAide(CWD, () => {}).then(
			() => undefined,
			(thrown: Error) => thrown,
		);

		expect(error).toBeInstanceOf(Error);
		for (const formerName of aidePackage.formerNames) {
			// The current name extends a former one, so match the former name only where it is not the prefix of the current name.
		expect(error?.message).not.toMatch(new RegExp(`${formerName}(?!-mcp)`));
		}
	});
});
