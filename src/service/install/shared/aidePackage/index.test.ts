import { describe, it, expect } from "vitest";
import aidePackage from "./index.js";

describe("aidePackage", () => {
	it("pins the package name", () => {
		expect(aidePackage.name).toBe("@aidemd-mcp/aidemd-mcp");
	});

	it("pins the global bin command", () => {
		expect(aidePackage.command).toBe("aidemd-mcp");
	});

	it("pins the global install command", () => {
		expect(aidePackage.installCommand).toBe("npm i -g @aidemd-mcp/aidemd-mcp");
	});

	it("builds installCommand from the package name", () => {
		expect(aidePackage.installCommand).toBe("npm i -g " + aidePackage.name);
	});

	it("pins the force install command", () => {
		expect(aidePackage.forceInstallCommand).toBe("npm i -g --force @aidemd-mcp/aidemd-mcp");
	});

	it("builds forceInstallCommand from the package name", () => {
		expect(aidePackage.forceInstallCommand).toBe("npm i -g --force " + aidePackage.name);
	});

	it("lists both former package names, oldest first", () => {
		expect(aidePackage.formerNames).toEqual(["@aidemd-mcp/server", "@aidemd-mcp/aidemd"]);
	});

	it("keeps the current name out of formerNames", () => {
		expect(aidePackage.formerNames).not.toContain(aidePackage.name);
	});
});
