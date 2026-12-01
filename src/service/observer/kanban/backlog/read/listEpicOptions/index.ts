import type { EpicNote, EpicOption } from "@/service/observer/kanban/types/index.js";

/**
 * The epics the backlog's filter offers: one per epic note, done ones included, an unreadable note
 * titled by its slug, ordered by title then slug. "No epic" is the page's own option, not listed here.
 * Pure; never throws.
 */
export default function listEpicOptions(notes: EpicNote[]): EpicOption[] {
	return notes
		.map((note): EpicOption => ({ slug: note.slug, title: note.state === "readable" ? note.title : note.slug }))
		.sort((left, right) => left.title.localeCompare(right.title) || left.slug.localeCompare(right.slug));
}
