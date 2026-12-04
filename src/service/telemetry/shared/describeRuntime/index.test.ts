import { describe, it, expect } from "vitest";
import describeRuntime from "./index.js";

const ENTRY = "/home/secret-user/code/project/dist/index.js";
const NO_PACKAGE_JSON = (): boolean => false;

describe("describeRuntime", () => {
	it("returns exactly the four runtime keys", async () => {
		const facts = await describeRuntime({ entryPath: ENTRY, platform: "linux", nodeVersion: "22.4.1", hasPackageJson: NO_PACKAGE_JSON });
		expect(Object.keys(facts).sort()).toEqual(["aidemdVersion", "launch", "node", "os"]);
	});

	it("reports the Node major as an integer", async () => {
		const facts = await describeRuntime({ entryPath: ENTRY, platform: "linux", nodeVersion: "22.4.1", hasPackageJson: NO_PACKAGE_JSON });
		expect(facts.node).toBe(22);
		expect(Number.isInteger(facts.node)).toBe(true);
	});

	it.each([
		["win32", "win32"],
		["darwin", "darwin"],
		["linux", "linux"],
		["freebsd", "other"],
	])("maps platform %s to %s", async (platform, expected) => {
		const facts = await describeRuntime({ entryPath: ENTRY, platform, nodeVersion: "22.0.0", hasPackageJson: NO_PACKAGE_JSON });
		expect(facts.os).toBe(expected);
	});

	it("never carries the entry path", async () => {
		const facts = await describeRuntime({ entryPath: ENTRY, platform: "linux", nodeVersion: "22.0.0", hasPackageJson: NO_PACKAGE_JSON });
		expect(JSON.stringify(facts)).not.toContain("secret-user");
	});

	it("classifies the launch from the entry path", async () => {
		const facts = await describeRuntime({ entryPath: "/home/a/.npm/_npx/x/node_modules/p/index.js", platform: "linux", nodeVersion: "22.0.0", hasPackageJson: NO_PACKAGE_JSON });
		expect(facts.launch).toBe("npx");
	});

	it("reads a node_modules install with a package.json beside it as other", async () => {
		const facts = await describeRuntime({
			entryPath: "/home/a/project/node_modules/p/index.js",
			platform: "linux",
			nodeVersion: "22.0.0",
			hasPackageJson: (folder) => folder === "/home/a/project",
		});
		expect(facts.launch).toBe("other");
	});

	it("reads a throwing package.json check as false, so a node_modules path is global", async () => {
		const facts = await describeRuntime({
			entryPath: "/usr/lib/node_modules/p/index.js",
			platform: "linux",
			nodeVersion: "22.0.0",
			hasPackageJson: () => {
				throw new Error("EACCES");
			},
		});
		expect(facts.launch).toBe("global");
	});

	it("runs with no input against the real process", async () => {
		const facts = await describeRuntime();
		expect(typeof facts.aidemdVersion).toBe("string");
		expect(["global", "npx", "other"]).toContain(facts.launch);
	});
});
