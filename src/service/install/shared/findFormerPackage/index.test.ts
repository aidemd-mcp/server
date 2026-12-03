import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("../checkGlobalPackage/index.js", () => ({
	default: vi.fn(),
}));

import aidePackage from "../aidePackage/index.js";
import checkGlobalPackage from "../checkGlobalPackage/index.js";
import findFormerPackage from "./index.js";

const mockCheckGlobalPackage = checkGlobalPackage as unknown as ReturnType<typeof vi.fn>;

beforeEach(() => {
	vi.clearAllMocks();
});

describe("findFormerPackage", () => {
	it("returns the former name that is installed globally", async () => {
		mockCheckGlobalPackage.mockImplementation(async (name: string) => name === aidePackage.formerNames[0]);
		expect(await findFormerPackage()).toBe(aidePackage.formerNames[0]);
	});

	it.each([...aidePackage.formerNames])("returns %s when it is the installed former name", async (installed) => {
		mockCheckGlobalPackage.mockImplementation(async (name: string) => name === installed);
		expect(await findFormerPackage()).toBe(installed);
	});

	it("returns @aidemd-mcp/server when both former names are installed", async () => {
		mockCheckGlobalPackage.mockResolvedValue(true);
		expect(await findFormerPackage()).toBe("@aidemd-mcp/server");
	});

	it("returns undefined when no former name is installed", async () => {
		mockCheckGlobalPackage.mockResolvedValue(false);
		expect(await findFormerPackage()).toBeUndefined();
	});

	it("checks each former name once and never the current package", async () => {
		mockCheckGlobalPackage.mockResolvedValue(false);
		await findFormerPackage();
		expect(mockCheckGlobalPackage.mock.calls.map(([name]) => name)).toEqual([...aidePackage.formerNames]);
		expect(mockCheckGlobalPackage).not.toHaveBeenCalledWith(aidePackage.name);
	});
});
