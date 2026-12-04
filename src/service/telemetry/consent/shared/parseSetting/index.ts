import { z } from "zod";
import isDate from "@/util/utcDate/isDate/index.js";
import type { TelemetrySetting } from "@/service/telemetry/types/index.js";

const dateField = z.string().refine(isDate, { message: "not a calendar date" });

/** Checked against `TelemetrySetting` so the schema and the type cannot drift. */
const settingSchema: z.ZodType<TelemetrySetting> = z.object({
	version: z.literal(1),
	noticeShownAt: z.string().datetime().nullable(),
	enabled: z.boolean(),
	enabledSince: dateField.nullable(),
	disabledBy: z.enum(["user", "do-not-track", "aidemd-disabled"]).nullable(),
	installId: z.string().uuid().nullable(),
	lastHandledDay: dateField.nullable(),
});

const DEFAULT_SETTING: TelemetrySetting = {
	version: 1,
	noticeShownAt: null,
	enabled: false,
	enabledSince: null,
	disabledBy: null,
	installId: null,
	lastHandledDay: null,
};

/**
 * Turns the setting file's text into a `TelemetrySetting`. A missing file
 * (`null`), invalid JSON, a failed schema check or any other `version` all
 * read as the defaults: notice not shown, off, no id. Returns a fresh object
 * each call, so callers may change it freely.
 */
export default function parseSetting(text: string | null): TelemetrySetting {
	if (text === null) return { ...DEFAULT_SETTING };

	let json: unknown;
	try {
		json = JSON.parse(text);
	} catch {
		return { ...DEFAULT_SETTING };
	}

	const parsed = settingSchema.safeParse(json);
	if (!parsed.success) return { ...DEFAULT_SETTING };

	return parsed.data;
}
