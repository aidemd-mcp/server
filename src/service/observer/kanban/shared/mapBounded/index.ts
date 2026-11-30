/**
 * Maps every item through an async function with at most `limit` calls in flight, so a folder of
 * thousands of notes never holds thousands of files open at once. Results keep the item order; a
 * rejection of `map` rejects the whole call.
 */
export default async function mapBounded<Item, Result>({
	items,
	limit,
	map,
}: {
	items: readonly Item[];
	limit: number;
	map: (item: Item) => Promise<Result>;
}): Promise<Result[]> {
	const results = new Array<Result>(items.length);
	let next = 0;

	async function work(): Promise<void> {
		while (next < items.length) {
			const index = next++;
			results[index] = await map(items[index]);
		}
	}

	await Promise.all(Array.from({ length: Math.min(limit, items.length) }, work));
	return results;
}
