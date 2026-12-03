import { spawn } from "node:child_process";

/**
 * Read the text of every `<tag>:<repoPath>` pair through ONE `git cat-file
 * --batch` process (a spawn per pair would cost ~0.3 s each on Windows).
 *
 * Each pair goes on stdin as a `<tag>:<repoPath>` line. Git answers each with a
 * header `<sha> blob <size>` followed by exactly `<size>` bytes and a newline,
 * or `<tag>:<repoPath> missing` for a tag without the file. Returns, per
 * `repoPath`, the texts found across the tags; a missing pair contributes
 * nothing. Every path in `repoPaths` gets a key, empty when no tag has it.
 *
 * Rejects when git cannot be run, exits non-zero, or answers in a shape this
 * parser does not know, so a partial read never passes as a complete one.
 */
export default async function readTaggedBlobs(
	repoRoot: string,
	tags: readonly string[],
	repoPaths: readonly string[],
): Promise<Map<string, string[]>> {
	const pairs: { repoPath: string; spec: string }[] = [];
	for (const repoPath of repoPaths) {
		for (const tag of tags) pairs.push({ repoPath, spec: `${tag}:${repoPath}` });
	}

	const output = await runBatch(repoRoot, pairs.map((pair) => pair.spec));

	const texts = new Map<string, string[]>(repoPaths.map((repoPath) => [repoPath, []]));
	let offset = 0;
	for (const pair of pairs) {
		const headerEnd = output.indexOf(0x0a, offset);
		if (headerEnd === -1) {
			throw new Error(`build-versions: git cat-file ended before answering ${pair.spec}`);
		}
		const header = output.toString("utf8", offset, headerEnd).trimEnd();
		offset = headerEnd + 1;

		if (header === `${pair.spec} missing`) continue;

		const match = /^[0-9a-f]+ blob (\d+)$/.exec(header);
		if (!match) {
			throw new Error(`build-versions: unexpected git cat-file reply for ${pair.spec}: "${header}"`);
		}
		const size = Number(match[1]);
		if (offset + size > output.length) {
			throw new Error(`build-versions: git cat-file reply for ${pair.spec} is truncated`);
		}
		texts.get(pair.repoPath)!.push(output.toString("utf8", offset, offset + size));
		offset += size + 1;
	}
	return texts;
}

function runBatch(repoRoot: string, specs: readonly string[]): Promise<Buffer> {
	return new Promise((resolve, reject) => {
		const child = spawn("git", ["cat-file", "--batch"], { cwd: repoRoot });
		const chunks: Buffer[] = [];
		const errors: Buffer[] = [];
		child.stdout.on("data", (chunk: Buffer) => chunks.push(chunk));
		child.stderr.on("data", (chunk: Buffer) => errors.push(chunk));
		child.on("error", reject);
		child.on("close", (code) => {
			if (code !== 0) {
				reject(new Error(`build-versions: git cat-file --batch exited ${code}: ${Buffer.concat(errors).toString("utf8").trim()}`));
				return;
			}
			resolve(Buffer.concat(chunks));
		});
		child.stdin.on("error", reject);
		child.stdin.end(specs.map((spec) => `${spec}\n`).join(""));
	});
}
