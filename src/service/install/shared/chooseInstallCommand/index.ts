import aidePackage from "../aidePackage/index.js";
import findFormerPackage from "../findFormerPackage/index.js";

/**
 * The global install to offer when the current package is not installed: the force
 * form when a former AIDE package is installed globally (it owns the `aidemd-mcp`
 * bin, so npm refuses the plain install with EEXIST), the plain form otherwise.
 * Callers that find the package already installed offer nothing and never call this.
 */
export default async function chooseInstallCommand(): Promise<string> {
	const former = await findFormerPackage();
	return former ? aidePackage.forceInstallCommand : aidePackage.installCommand;
}
