import { describe, it, expect } from "vitest";
import classifyLaunch from "./index.js";

describe("classifyLaunch", () => {
	it.each([
		["Windows global install", "C:\\Program Files\\nodejs\\node_modules\\@aidemd-mcp\\aidemd-mcp\\dist\\index.js", "win32", [], "global"],
		["Windows global, mixed case", "c:\\program files\\NODEJS\\Node_Modules\\@aidemd-mcp\\aidemd-mcp\\dist\\index.js", "win32", [], "global"],
		["Windows default npm prefix under APPDATA", "C:\\Users\\a\\AppData\\Roaming\\npm\\node_modules\\@aidemd-mcp\\aidemd-mcp\\dist\\index.js", "win32", [], "global"],
		["Windows npx cache", "C:\\Users\\a\\AppData\\Local\\npm-cache\\_npx\\abc123\\node_modules\\@aidemd-mcp\\aidemd-mcp\\dist\\index.js", "win32", [], "npx"],
		["Windows local node_modules install", "D:\\proj\\node_modules\\@aidemd-mcp\\aidemd-mcp\\dist\\index.js", "win32", ["D:\\proj"], "other"],
		["Windows local install, project folder in other case", "D:\\Proj\\node_modules\\@aidemd-mcp\\aidemd-mcp\\dist\\index.js", "win32", ["d:\\proj"], "other"],
		["Windows repo checkout", "D:\\Code\\Me\\aidemd-mcp\\dist\\index.js", "win32", [], "other"],
		["nvm-windows", "C:\\Users\\a\\AppData\\Roaming\\nvm\\v22.11.0\\node_modules\\@aidemd-mcp\\aidemd-mcp\\dist\\index.js", "win32", [], "global"],
		["macOS global install", "/usr/local/lib/node_modules/@aidemd-mcp/aidemd-mcp/dist/index.js", "darwin", [], "global"],
		["Linux global install", "/usr/lib/node_modules/@aidemd-mcp/aidemd-mcp/dist/index.js", "linux", [], "global"],
		["nvm", "/home/a/.nvm/versions/node/v22.11.0/lib/node_modules/@aidemd-mcp/aidemd-mcp/dist/index.js", "linux", [], "global"],
		["Volta", "/home/a/.volta/tools/image/packages/@aidemd-mcp/aidemd-mcp/lib/node_modules/@aidemd-mcp/aidemd-mcp/dist/index.js", "linux", [], "global"],
		["Homebrew", "/opt/homebrew/lib/node_modules/@aidemd-mcp/aidemd-mcp/dist/index.js", "darwin", [], "global"],
		["macOS npx cache", "/Users/a/.npm/_npx/abc123/node_modules/@aidemd-mcp/aidemd-mcp/dist/index.js", "darwin", [], "npx"],
		["Linux npx cache", "/home/a/.npm/_npx/abc123/node_modules/@aidemd-mcp/aidemd-mcp/dist/index.js", "linux", [], "npx"],
		["Linux local node_modules install", "/home/a/project/node_modules/@aidemd-mcp/aidemd-mcp/dist/index.js", "linux", ["/home/a/project"], "other"],
		["Linux repo checkout", "/home/a/code/aidemd-mcp/dist/index.js", "linux", [], "other"],
	])("%s", (_name, entryRealPath, platform, projectFolders, expected) => {
		const known = projectFolders.map((folder) => (platform === "win32" ? folder.toLowerCase() : folder));
		const hasPackageJson = (folder: string): boolean => known.includes(platform === "win32" ? folder.toLowerCase() : folder);

		expect(classifyLaunch({ entryPath: entryRealPath, entryRealPath, platform, hasPackageJson })).toBe(expected);
	});

	it("reads npx from the raw entry path when only it carries an _npx segment", () => {
		const launch = classifyLaunch({
			entryPath: "/home/a/.npm/_npx/abc123/node_modules/.bin/aidemd-mcp",
			entryRealPath: "/home/a/.npm/_npx/abc123/node_modules/@aidemd-mcp/aidemd-mcp/dist/index.js".replace("_npx", "cache"),
			platform: "linux",
			hasPackageJson: () => false,
		});
		expect(launch).toBe("npx");
	});

	it("asks for the package.json of the folder that contains the nearest node_modules", () => {
		const asked: string[] = [];
		classifyLaunch({
			entryPath: "/a/node_modules/x/node_modules/y/index.js",
			entryRealPath: "/a/node_modules/x/node_modules/y/index.js",
			platform: "linux",
			hasPackageJson: (folder) => {
				asked.push(folder);
				return false;
			},
		});
		expect(asked).toEqual(["/a/node_modules/x"]);
	});
});
