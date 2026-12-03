import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/service/install/shared/checkGlobalPackage/index.js", () => ({
	default: vi.fn(),
}));
vi.mock("@/service/install/shared/findFormerPackage/index.js", () => ({
	default: vi.fn(),
}));

import aidePackage from "@/service/install/shared/aidePackage/index.js";
import checkGlobalPackage from "@/service/install/shared/checkGlobalPackage/index.js";
import findFormerPackage from "@/service/install/shared/findFormerPackage/index.js";
import readGlobalPackage from "./index.js";

const mockCheck = checkGlobalPackage as ReturnType<typeof vi.fn>;
const mockFindFormer = findFormerPackage as ReturnType<typeof vi.fn>;

beforeEach(() => {
	vi.clearAllMocks();
	mockCheck.mockResolvedValue(false);
	mockFindFormer.mockResolvedValue(undefined);
});

describe("readGlobalPackage", () => {
	it("reports installed with the plain command and skips the former-package lookup", async () => {
		mockCheck.mockResolvedValue(true);

		const result = await readGlobalPackage();

		expect(mockCheck).toHaveBeenCalledWith(aidePackage.name);
		expect(mockFindFormer).not.toHaveBeenCalled();
		expect(result).toEqual({
			name: aidePackage.name,
			installed: true,
			installCommand: aidePackage.installCommand,
		});
	});

	it("reports not installed with the plain command when no former package is installed", async () => {
		const result = await readGlobalPackage();

		expect(result).toEqual({
			name: aidePackage.name,
			installed: false,
			installCommand: aidePackage.installCommand,
		});
	});

	it.each(["@aidemd-mcp/aidemd", "@aidemd-mcp/server"])(
		"hands out the --force command when %s is installed",
		async (former) => {
			mockFindFormer.mockResolvedValue(former);

			const result = await readGlobalPackage();

			expect(result.installed).toBe(false);
			expect(result.installCommand).toBe("npm i -g --force @aidemd-mcp/aidemd-mcp");
			expect(result.installCommand).toBe(aidePackage.forceInstallCommand);
		},
	);
});
