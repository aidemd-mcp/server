/** The UTC day this process recorded the notice on; null until it does. Process-local, never persisted. */
let recordedDay: string | null = null;

/**
 * The process-local "notice recorded here" flag behind row 6 of the send
 * decision. It stores the UTC day, not a boolean: init and the CLI exit the
 * same day and never see it expire, while the long-lived observer stops
 * answering `notice-this-run` once that UTC day has ended.
 */
export default {
	/** Records that this process showed the notice on `day` (`YYYY-MM-DD`). */
	mark(day: string): void {
		recordedDay = day;
	},
	/** The day the notice was recorded in this process, or null when it was not. */
	recordedOn(): string | null {
		return recordedDay;
	},
};
