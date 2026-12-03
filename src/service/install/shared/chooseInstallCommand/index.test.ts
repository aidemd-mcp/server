import { describe, it, expect, beforeEach, vi } from "vitest";

vi.mock("../findFormerPackage/index.js", () => ({ default: vi.fn() }));

import findFormerPackage from "../findFormerPackage/index.js";
import aidePackage from "../aidePackage/index.js";
import chooseInstallCommand from "./index.js";

const mockFindFormerPackage = findFormerPackage as ReturnType<typeof vi.fn>;

beforeEach(() => {
	vi.clearAllMocks();
});

describe("chooseInstallCommand", () => {
	it.each(aidePackage.formerNames)("is the force command when %s is installed globally", async (former) => {
		mockFindFormerPackage.mockResolvedValue(former);

		expect(await chooseInstallCommand()).toBe(aidePackage.forceInstallCommand);
	});

	it("is the plain command when no former package is installed", async () => {
		mockFindFormerPackage.mockResolvedValue(undefined);

		expect(await chooseInstallCommand()).toBe(aidePackage.installCommand);
	});
});
