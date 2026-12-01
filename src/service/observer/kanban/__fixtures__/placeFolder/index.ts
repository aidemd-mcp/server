/**
 * Test-only: where a task folder lies under the project folder, written out and importing nothing
 * from the module, so a wrong path cannot be wrong in the code and in the test alike. The four
 * columns are `board/<folder>`; any other folder answers itself.
 */
export default function placeFolder(folder: string): string {
	const columns = ["todo", "in-progress", "in-review", "done"];
	return columns.includes(folder) ? `board/${folder}` : folder;
}
