import { describe, it, expect } from "vitest";
import detectCi from "./index.js";

describe("detectCi", () => {
	it.each([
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
	])("detects CI from %s alone", (name) => {
		expect(detectCi({ [name]: "1" })).toBe(true);
	});

	it("detects CI from CI=true and CI=1", () => {
		expect(detectCi({ CI: "true" })).toBe(true);
		expect(detectCi({ CI: "1" })).toBe(true);
	});

	it.each([["false"], ["0"], [""]])("does not detect CI from CI=%j", (value) => {
		expect(detectCi({ CI: value })).toBe(false);
	});

	it("does not detect CI from an empty named variable", () => {
		expect(detectCi({ GITHUB_ACTIONS: "" })).toBe(false);
	});

	it("does not detect CI from an empty environment", () => {
		expect(detectCi({})).toBe(false);
	});
});
