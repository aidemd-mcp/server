import { describe, expect, it } from "vitest";
import buildAxis from "@/observer/page/SessionView/RoadmapView/buildTimeline/buildAxis/index.js";
import findCentre from "./index.js";
import findLeft from "../findLeft/index.js";

const AXIS = buildAxis({ sprints: [{ name: "s4", status: "active", start: "2026-09-01", end: "2027-01-31" }], today: "2026-12-01", scale: "weeks" });

describe("findCentre and findLeft", () => {
	it("round-trip a day that needs no clamping", () => {
		const viewWidth = 300;
		for (const day of ["2026-10-20", "2026-12-01", "2026-12-23"]) {
			expect(findCentre({ left: findLeft({ day, viewWidth, axis: AXIS }), viewWidth, axis: AXIS })).toBe(day);
		}
	});

	it("holds the offset between 0 and the furthest the axis scrolls", () => {
		expect(findLeft({ day: AXIS.first, viewWidth: 300, axis: AXIS })).toBe(0);
		expect(findLeft({ day: AXIS.last, viewWidth: 300, axis: AXIS })).toBe(AXIS.width - 300);
		expect(findLeft({ day: "2030-01-01", viewWidth: 300, axis: AXIS })).toBe(AXIS.width - 300);
		expect(findLeft({ day: "2020-01-01", viewWidth: 300, axis: AXIS })).toBe(0);
	});

	it("is 0 when the view is wider than the axis", () => {
		expect(findLeft({ day: "2026-12-01", viewWidth: AXIS.width + 500, axis: AXIS })).toBe(0);
	});

	it("gives the first or last day for a middle outside the axis", () => {
		expect(findCentre({ left: -5000, viewWidth: 300, axis: AXIS })).toBe(AXIS.first);
		expect(findCentre({ left: AXIS.width + 5000, viewWidth: 300, axis: AXIS })).toBe(AXIS.last);
	});

	it("puts today's own day in the middle when today's line is centred", () => {
		const viewWidth = 300;
		expect(findCentre({ left: AXIS.todayLeft - viewWidth / 2, viewWidth, axis: AXIS })).toBe("2026-12-01");
	});
});
