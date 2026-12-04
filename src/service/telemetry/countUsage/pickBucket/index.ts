/**
 * The key of the last edge whose `from` is at or below `value`: lower bound
 * inclusive, upper bound exclusive. Edges must be ascending by `from`. A value
 * below every edge (a negative duration from clock skew) falls in the first.
 */
export default function pickBucket<Key extends string>({
	value,
	edges,
}: {
	value: number;
	edges: readonly { key: Key; from: number }[];
}): Key {
	let picked = edges[0].key;
	for (const edge of edges) {
		if (edge.from <= value) picked = edge.key;
	}
	return picked;
}
