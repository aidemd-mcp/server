import aidePackage from "../aidePackage/index.js";
import checkGlobalPackage from "../checkGlobalPackage/index.js";

/**
 * Names the former AIDE package that is installed globally, if any. The former
 * package owns the shared `aidemd-mcp` bin, so npm refuses (EEXIST) to install
 * the current package beside it; init, the hooks category and upgrade all use this
 * to learn which former name is in the way before they offer the install. Checks `aidePackage.formerNames` in list order through
 * `checkGlobalPackage`, stops at the first hit, and resolves `undefined` when
 * none is installed (including when npm is missing). Never throws.
 */
export default async function findFormerPackage(): Promise<string | undefined> {
	for (const name of aidePackage.formerNames) {
		if (await checkGlobalPackage(name)) return name;
	}
	return undefined;
}
