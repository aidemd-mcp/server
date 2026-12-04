/**
 * The UTC calendar date of an instant, written "YYYY-MM-DD". Never local
 * time: every telemetry "day" is the UTC date, so two modules never disagree
 * about which day an instant belongs to.
 */
export default function format({ at }: { at: Date }): string {
	return at.toISOString().slice(0, 10);
}
