/**
 * Single source of AIDE's npm package name, its global bin command, and the
 * global install commands. Every launcher, remediation phrase and install offer
 * reads these instead of restating the strings. `forceInstallCommand` is the
 * install to offer when a former package is installed globally and the current
 * one is not: the former package owns the `aidemd-mcp` bin, so npm refuses the
 * plain install with EEXIST, and `--force` installs anyway and leaves the former
 * package in place. `formerNames` are read to recognize hooks earlier releases
 * wrote, so install and upgrade replace them instead of duplicating them. They
 * are also read by `findFormerPackage`, which init, the hooks category and
 * upgrade use to choose the force install. Upgrade reads them as well to move a
 * host's pinned launcher from any former name straight to the current name. They
 * are never installed or fetched. The version is deliberately not here: it is
 * read at runtime from package.json by `@/util/readPackageVersion`, the single
 * version source for the handshake, `aide_info` and the observer.
 */
export default {
	name: "@aidemd-mcp/aidemd-mcp",
	command: "aidemd-mcp",
	installCommand: "npm i -g @aidemd-mcp/aidemd-mcp",
	forceInstallCommand: "npm i -g --force @aidemd-mcp/aidemd-mcp",
	formerNames: ["@aidemd-mcp/server", "@aidemd-mcp/aidemd"],
} as const;
