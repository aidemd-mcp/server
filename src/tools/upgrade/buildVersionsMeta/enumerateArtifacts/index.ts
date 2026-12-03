import {
	listMethodologyDocs,
	listAgents,
	listSkills,
	listReferencePages,
	getCanonicalPath,
} from "@/service/install/initContent/index.js";

/**
 * A single deliverable artifact with its namespaced slug and repo-relative
 * path. The slug is the key that appears in versions.json. The repoPath
 * is passed to `git log -- <repoPath>` to retrieve version metadata.
 */
export interface ArtifactEntry {
	slug: string;
	repoPath: string;
}

/**
 * Return a flat array of every deliverable artifact across all categories.
 * Pure and synchronous — reads only from in-memory registries, performs no I/O.
 *
 * Categories covered:
 * - `docs/*`        — methodology docs (from listMethodologyDocs)
 * - `agents/*`      — pipeline agent files (from listAgents)
 * - `skills/*`      — skill templates (from listSkills)
 * - `reference/*`   — tool and hook reference pages (from listReferencePages)
 * - `bin/*`         — binary helpers
 */
export default function enumerateArtifacts(): ArtifactEntry[] {
	const entries: ArtifactEntry[] = [];

	for (const doc of listMethodologyDocs()) {
		entries.push({
			slug: `docs/${doc.hostFilename.replace(/\.md$/, "")}`,
			repoPath: getCanonicalPath(doc.canonical),
		});
	}

	for (const agent of listAgents()) {
		// agent.canonical already carries the category prefix (e.g. "agents/aide/aide-spec-writer")
		entries.push({
			slug: agent.canonical,
			repoPath: getCanonicalPath(agent.canonical),
		});
	}

	for (const skill of listSkills()) {
		// skill.canonical already carries the category prefix (e.g. "skills/study-playbook")
		entries.push({
			slug: skill.canonical,
			repoPath: getCanonicalPath(skill.canonical),
		});
	}

	for (const page of listReferencePages()) {
		// page.canonical already carries the category prefix (e.g. "reference/tools/aide_info")
		entries.push({
			slug: page.canonical,
			repoPath: getCanonicalPath(page.canonical),
		});
	}

	entries.push({
		slug: "bin/aide-tree",
		repoPath: ".aide/bin/aide-tree.mjs",
	});

	return entries;
}
