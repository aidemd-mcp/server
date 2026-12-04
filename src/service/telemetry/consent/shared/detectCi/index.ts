import isSwitchSet from "@/service/telemetry/consent/shared/isSwitchSet/index.js";

/** CI markers that count when they hold any non-empty value; `CI` itself follows the switch rule. */
const CI_VARIABLES = [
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
] as const;

/** Whether the given environment looks like a CI run: `CI` set, or any known CI marker non-empty. */
export default function detectCi(env: NodeJS.ProcessEnv): boolean {
	if (isSwitchSet(env.CI)) return true;
	return CI_VARIABLES.some((name) => (env[name] ?? "") !== "");
}
