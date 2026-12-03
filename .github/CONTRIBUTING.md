# Contributing to AIDE

Thanks for helping. AIDE is an open-source agentic SDLC framework for intent-driven, spec-driven development, and this repository is `@aidemd-mcp/aidemd-mcp`: the methodology docs, the skills and subagents, the MCP toolkit, the brain interface and the observer.

## Before you start

- **Bugs and ideas:** open an [issue](https://github.com/aidemd-mcp/aidemd-mcp/issues) first, so we can agree on the change before you write it. Small fixes (a typo, a broken link) can go straight to a pull request.
- **Security problems:** never in a public issue. See [SECURITY.md](https://github.com/aidemd-mcp/aidemd-mcp/blob/main/.github/SECURITY.md).

## Set up

You need a current Node LTS (CI uses the latest LTS) and npm.

```bash
git clone https://github.com/aidemd-mcp/aidemd-mcp.git
cd server
npm install
npm run build
npm test
```

## How changes are made here

This project is built with AIDE itself, so a few rules follow from the methodology:

- **Intent first.** Folders that hold a module carry a short `.aide` intent spec next to the code. Read it before changing the code, and if your change alters what a module is for or what counts as success, change the spec in the same pull request. The methodology is in [`.aide/docs/`](https://github.com/aidemd-mcp/aidemd-mcp/tree/main/.aide/docs).
- **Tests are part of the change.** New behavior comes with tests, and `npm test` must pass.
- **Keep the changelog current.** Anything a user of the package would notice gets a bullet under `## [Unreleased]` in [`CHANGELOG.md`](https://github.com/aidemd-mcp/aidemd-mcp/blob/main/CHANGELOG.md). A change that leaves existing project files on an old format needs a `[migration]` entry; the changelog's header explains the form.
- **Tools and hooks have reference pages.** Changing an MCP tool or a Claude Code hook means updating its page under [`.aide/reference/`](https://github.com/aidemd-mcp/aidemd-mcp/tree/main/.aide/reference) in the same change. After changing a tool page, run `npm run build:readme` and commit the regenerated `README.md`; a test fails when the README's Tools section is stale.
- **Agent, command and skill prompts** under `.claude/` ship to every project that installs AIDE. Edit them directly and keep them precise.

## Pull requests

- Keep each pull request to one change, with a description of what changed and why.
- Make sure `npm run build` and `npm test` pass locally; CI runs both.
- Maintainers cut releases; contributors don't bump the version.

By contributing, you agree that your contributions are licensed under the project's [MIT License](https://github.com/aidemd-mcp/aidemd-mcp/blob/main/LICENSE).
