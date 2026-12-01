import { describe, expect, it } from "vitest";
import makeRoadmap from "@/observer/page/__fixtures__/makeRoadmap/index.js";
import makeRoadmapRow from "@/observer/page/__fixtures__/makeRoadmapRow/index.js";
import buildOptions from "./index.js";

describe("buildOptions", () => {
	it("lists epics in the read's order, whether No epic exists, and each sprint name once", () => {
		expect(buildOptions({ result: makeRoadmap() })).toEqual({
			epics: [
				{ slug: "auth", title: "Auth" },
				{ slug: "scoring", title: "Scoring" },
				{ slug: "legacy", title: "Legacy" },
				{ slug: "someday", title: "Someday" },
			],
			hasNoEpic: true,
			sprints: ["s3", "s4", "s1"],
		});
	});

	it("names an unreadable epic by its slug and says there is no No epic row when it has no sprints", () => {
		const result = makeRoadmap({ rows: [makeRoadmapRow({ slug: "broken", unreadable: "bad yaml" })], noEpic: [] });
		expect(buildOptions({ result })).toEqual({ epics: [{ slug: "broken", title: "broken" }], hasNoEpic: false, sprints: [] });
	});
});
