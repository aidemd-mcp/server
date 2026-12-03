# Security Policy

## Supported versions

Security fixes go into the latest published version of `@aidemd-mcp/aidemd-mcp`. Upgrade to it before reporting, and check whether the problem still happens there:

```bash
npm i -g @aidemd-mcp/aidemd-mcp@latest
```

## Reporting a vulnerability

Please report security problems privately. Do not open a public issue.

- **Preferred:** [report a vulnerability](https://github.com/aidemd-mcp/aidemd-mcp/security/advisories/new) through GitHub's private vulnerability reporting.
- **Email:** security@aidemd.dev

Include what you can of:

- the version (`npm ls -g @aidemd-mcp/aidemd-mcp`, or the pinned version in your `.mcp.json`), your OS and Node version, and the MCP client you use;
- what an attacker can do, and the steps to reproduce it;
- any proof-of-concept, logs or files involved, with secrets removed.

We will confirm we received the report, keep you updated while we work on it, and credit you in the release notes if you want to be named.

## Scope

In scope is the code in this repository and the published npm package: the MCP server and its tools, the `aidemd-mcp` command line (including the Claude Code hook and the local observer page), and the files `aidemd-mcp init` and `aide_upgrade` write into a project.

The observer runs on `127.0.0.1` only and every request needs its access token. Anything that lets another user or a web page read or change observer data, or that writes outside the project or AIDE's own per-user folder, is in scope.

Out of scope: vulnerabilities in third-party MCP clients, in brain backends such as Obsidian, or in dependencies that are already publicly reported upstream.
