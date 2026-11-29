import { describe, it, expect } from "vitest";
import aidePackage from "./index.js";

describe("aidePackage", () => {
	it("pins the package name", () => {
		expect(aidePackage.name).toBe("@aidemd-mcp/aidemd");
	});

	it("pins the global bin command", () => {
		expect(aidePackage.command).toBe("aidemd-mcp");
	});

	it("pins the global install command", () => {
		expect(aidePackage.installCommand).toBe("npm i -g @aidemd-mcp/aidemd");
	});

	it("builds installCommand from the package name", () => {
		expect(aidePackage.installCommand).toBe("npm i -g " + aidePackage.name);
	});

	it("lists the former package name", () => {
		expect(aidePackage.formerNames).toEqual(["@aidemd-mcp/server"]);
	});

	it("keeps the current name out of formerNames", () => {
		expect(aidePackage.formerNames).not.toContain(aidePackage.name);
	});
});
