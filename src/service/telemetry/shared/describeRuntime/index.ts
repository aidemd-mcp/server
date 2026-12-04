import { existsSync } from "node:fs";
import { realpath } from "node:fs/promises";
import { join } from "node:path";
import readPackageVersion from "@/util/readPackageVersion/index.js";
import type { OsName, RuntimeFacts } from "@/service/telemetry/types/index.js";
import classifyLaunch from "./classifyLaunch/index.js";

type DescribeRuntimeInput = {
	entryPath?: string;
	platform?: string;
	nodeVersion?: string;
	hasPackageJson?: (folder: string) => boolean;
};

const KNOWN_OS: readonly string[] = ["win32", "darwin", "linux"];

/**
 * Collects the four runtime facts the usage ping carries: AIDEMD version, launch
 * kind, OS name and Node major version. Every input defaults to the running
 * process and can be injected for tests. The launch kind comes from a path check
 * on the entry script, whose one machine read is the `package.json` check (a
 * check that throws reads as false). Only the four facts are returned; the entry
 * path is used to classify the launch and never reaches the result.
 */
export default async function describeRuntime({
	entryPath = process.argv[1] ?? "",
	platform = process.platform,
	nodeVersion = process.versions.node,
	hasPackageJson = (folder) => existsSync(join(folder, "package.json")),
}: DescribeRuntimeInput = {}): Promise<RuntimeFacts> {
	const entryRealPath = await realpath(entryPath).catch(() => entryPath);
	const os = (KNOWN_OS.includes(platform) ? platform : "other") as OsName;
	const safeHasPackageJson = (folder: string): boolean => {
		try {
			return hasPackageJson(folder);
		} catch {
			return false;
		}
	};

	return {
		aidemdVersion: readPackageVersion(),
		launch: classifyLaunch({ entryPath, entryRealPath, platform, hasPackageJson: safeHasPackageJson }),
		os,
		node: Number.parseInt(nodeVersion.split(".")[0] ?? "", 10),
	};
}
