import { mkdtemp, readdir, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import noticeText from "@/service/telemetry/consent/noticeText/index.js";
import recordNoticeShown from "@/service/telemetry/consent/recordNoticeShown/index.js";
import buildTelemetryView from "./index.js";

let home: string;

/** Every CI marker `detectCi` reads (its `CI_VARIABLES` is module-private), plus the off switches. */
const AMBIENT_SWITCHES = [
	"CI",
	"DO_NOT_TRACK",
	"AIDEMD_TELEMETRY_DISABLED",
	"GITHUB_ACTIONS",
	"GITLAB_CI",
	"BUILDKITE",
	"CIRCLECI",
	"TF_BUILD",
	"JENKINS_URL",
	"TEAMCITY_VERSION",
	"TRAVIS",
	"BITBUCKET_BUILD_NUMBER",
	"CODEBUILD_BUILD_ID",
];

beforeEach(async () => {
	home = await mkdtemp(join(tmpdir(), "aide-telemetry-view-"));
	vi.stubEnv("AIDEMD_HOME", home);
	for (const name of AMBIENT_SWITCHES) vi.stubEnv(name, "");
});

afterEach(async () => {
	vi.unstubAllEnvs();
	await rm(home, { recursive: true, force: true });
});

describe("buildTelemetryView", () => {
	it("reads an untouched machine as notice not shown, off, with the notice text, and writes nothing", async () => {
		expect(await buildTelemetryView()).toEqual({
			allowed: false,
			decidedBy: "notice-not-shown",
			enabled: false,
			disabledBy: null,
			noticeShown: false,
			noticeText,
		});
		expect(await readdir(home)).toEqual([]);
	});

	it("reports the notice as shown and telemetry on after Got it, held back for the rest of the UTC day", async () => {
		await recordNoticeShown({ interactive: true });

		expect(await buildTelemetryView()).toMatchObject({ noticeShown: true, enabled: true, disabledBy: null, allowed: false, decidedBy: "notice-this-run" });
	});

	it("names the switch set in the observer's own environment", async () => {
		vi.stubEnv("DO_NOT_TRACK", "1");

		expect(await buildTelemetryView()).toMatchObject({ allowed: false, decidedBy: "do-not-track" });
	});

	it("names CI when the observer runs under CI", async () => {
		vi.stubEnv("CI", "true");

		expect(await buildTelemetryView()).toMatchObject({ allowed: false, decidedBy: "ci" });
	});
});
