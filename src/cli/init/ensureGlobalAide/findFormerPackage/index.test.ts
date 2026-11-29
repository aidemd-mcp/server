import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("@/service/install/shared/checkGlobalPackage/index.js", () => ({
	default: vi.fn(),
}));

import aidePackage from "@/service/install/shared/aidePackage/index.js";
import checkGlobalPackage from "@/service/install/shared/checkGlobalPackage/index.js";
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
