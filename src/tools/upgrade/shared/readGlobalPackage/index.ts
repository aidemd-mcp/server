import type { GlobalPackageStatus } from "@/types/index.js";
import aidePackage from "@/service/install/shared/aidePackage/index.js";
import checkGlobalPackage from "@/service/install/shared/checkGlobalPackage/index.js";
import findFormerPackage from "@/service/install/shared/findFormerPackage/index.js";

/**
 * Reports whether the aide package is installed globally, with the command that
 * installs it. When the package is not installed and a former AIDE package is,
 * the command is `aidePackage.forceInstallCommand`: the former package owns the
 * `aidemd-mcp` bin, so a plain `npm i -g` refuses with EEXIST, and `--force`
 * installs beside it without removing it. Otherwise the plain
 * `aidePackage.installCommand`. The former-package lookup runs only when the
 * package itself is not installed. Never throws: both checks it composes never throw.
 */
export default async function readGlobalPackage(): Promise<GlobalPackageStatus> {
	if (await checkGlobalPackage(aidePackage.name)) {
		return { name: aidePackage.name, installed: true, installCommand: aidePackage.installCommand };
	}
	const former = await findFormerPackage();
	return {
		name: aidePackage.name,
		installed: false,
		installCommand: former === undefined ? aidePackage.installCommand : aidePackage.forceInstallCommand,
	};
}
