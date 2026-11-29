/**
 * Single source of AIDE's npm package name, its global bin command, and the
 * global install command. Every launcher, remediation phrase and install offer
 * reads these instead of restating the strings. `formerNames` lists the package
 * names AIDE shipped under before the current one. They are read only to
 * recognize hooks earlier releases wrote into host projects, so install and
 * upgrade replace them instead of duplicating them; they are never written,
 * installed or fetched. They are shown in one place only: init's refusal when a
 * former package is installed globally and still owns the command, so the user
 * knows why init stopped and that the force install it advises keeps that
 * package in place. The version is deliberately not
 * here: it is read at runtime from package.json by `@/util/readPackageVersion`,
 * the single version source for the handshake, `aide_info` and the observer.
 */
export default {
	name: "@aidemd-mcp/aidemd",
	command: "aidemd-mcp",
	installCommand: "npm i -g @aidemd-mcp/aidemd",
	formerNames: ["@aidemd-mcp/server"],
} as const;
