/**
 * What the user can do about a board still in the old layout: the one text the legacy board
 * carries and the planning reads answer with. Its own module because `boardHints` is keyed
 * exactly by unavailable reasons, and this hint belongs to answers that are not unavailable.
 */
const MIGRATE_HINT =
	"This board still uses the old layout, with Backlog as a board column. Run /aide:upgrade to move it to sprints; until then Backlog, Epics and Roadmap are not available.";

export default MIGRATE_HINT;
