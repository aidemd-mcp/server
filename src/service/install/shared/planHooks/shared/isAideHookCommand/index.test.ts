import { describe, it, expect } from "vitest";
import isAideHookCommand from "./index.js";

describe("isAideHookCommand", () => {
	it.each([
		"aidemd-mcp hook",
		"aidemd-mcp.cmd hook",
		"aidemd-mcp.exe hook",
		"aidemd-mcp.ps1 hook",
		"C:\\Users\\me\\AppData\\Roaming\\npm\\aidemd-mcp.cmd hook",
		"/usr/local/bin/aidemd-mcp hook",
		"npx -y @aidemd-mcp/server@0.18.0 hook",
		"npx @aidemd-mcp/server hook",
		"npx.cmd --yes -q @aidemd-mcp/server@latest hook",
		"cmd /c npx -y @aidemd-mcp/server hook",
		"CMD.EXE /C aidemd-mcp hook",
		"node \"C:/Users/me/AppData/Roaming/npm/node_modules/@aidemd-mcp/server/dist/index.js\" hook",
		"node \"C:\\Users\\me\\AppData\\Roaming\\npm\\node_modules\\@aidemd-mcp\\server\\dist\\index.js\" hook",
		"node.exe '/usr/lib/node_modules/@aidemd-mcp/server/dist/index.js' hook",
		"/usr/bin/node /usr/lib/node_modules/@aidemd-mcp/server/dist/index.js hook",
		"aidemd-mcp hook SessionEnd",
		"npx -y @aidemd-mcp/server hook Stop",
		"  aidemd-mcp   hook  ",
		"npx -y @aidemd-mcp/aidemd@0.21.0 hook",
		"npx @aidemd-mcp/aidemd hook",
		"npx.cmd --yes -q @aidemd-mcp/aidemd@latest hook",
		"cmd /c npx -y @aidemd-mcp/aidemd hook",
		"node \"C:/Users/me/AppData/Roaming/npm/node_modules/@aidemd-mcp/aidemd/dist/index.js\" hook",
		"node \"C:\\Users\\me\\AppData\\Roaming\\npm\\node_modules\\@aidemd-mcp\\aidemd\\dist\\index.js\" hook",
		"node.exe '/usr/lib/node_modules/@aidemd-mcp/aidemd/dist/index.js' hook",
		"npx -y @aidemd-mcp/aidemd hook Stop",
		"npx @aidemd-mcp/aidemd-mcp hook",
		"npx -y @aidemd-mcp/aidemd-mcp@0.25.0 hook",
		"npx.cmd --yes -q @aidemd-mcp/aidemd-mcp@latest hook",
		"cmd /c npx -y @aidemd-mcp/aidemd-mcp hook",
		"node \"C:/Users/me/AppData/Roaming/npm/node_modules/@aidemd-mcp/aidemd-mcp/dist/index.js\" hook",
		"node \"C:\\Users\\me\\AppData\\Roaming\\npm\\node_modules\\@aidemd-mcp\\aidemd-mcp\\dist\\index.js\" hook",
		"npx -y @aidemd-mcp/aidemd-mcp hook Stop",
	])("recognizes %j", (command) => {
		expect(isAideHookCommand(command)).toBe(true);
	});

	it.each([
		"my-tool hook",
		"aidemd-mcp sync",
		"aidemd-mcp",
		"aidemd-mcp hook Notification",
		"aidemd-mcp hook SessionEnd extra",
		"node ./dist/index.js hook",
		"node \"C:/work/@aidemd-mcp/other/dist/index.js\" hook",
		"node a.js b.js hook",
		"npx other-pkg hook",
		"npx -y hook",
		"npx @aidemd-mcp/server-extra hook",
		"npx @aidemd-mcp/aidemd-extra hook",
		"node \"C:/work/@aidemd-mcp/aidemd-extra/dist/index.js\" hook",
		"npx @aidemd-mcp/aidemd-mcp-extra hook",
		"node \"C:/work/@aidemd-mcp/aidemd-mcp-extra/dist/index.js\" hook",
		"aidemd hook",
		"cmd /c my-tool hook",
		"hook",
		"",
		"   ",
	])("rejects %j", (command) => {
		expect(isAideHookCommand(command)).toBe(false);
	});
});
