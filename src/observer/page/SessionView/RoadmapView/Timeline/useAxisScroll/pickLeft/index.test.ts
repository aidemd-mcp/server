import { describe, expect, it } from "vitest";
import buildAxis from "@/observer/page/SessionView/RoadmapView/buildTimeline/buildAxis/index.js";
import type { TimelineScale } from "@/observer/page/types/index.js";
import findCentre from "../findCentre/index.js";
import findLeft from "../findLeft/index.js";
import pickLeft from "./index.js";

const SPRINTS = [{ name: "s4", status: "active" as const, start: "2026-09-01", end: "2027-01-31" }];
const axisAt = (scale: TimelineScale) => buildAxis({ sprints: SPRINTS, today: "2026-12-01", scale });
const VIEW = 900;
const isShown = ({ left, todayLeft }: { left: number; todayLeft: number }) => todayLeft >= left && todayLeft <= left + VIEW;

describe("pickLeft", () => {
	it("puts today in the middle when no centre is held", () => {
		const axis = axisAt("weeks");
		const left = pickLeft({ axis, previous: axis, centre: null, viewWidth: VIEW });
		expect(findCentre({ left, viewWidth: VIEW, axis })).toBe("2026-12-01");
	});

	it("keeps the held centre when today stays in view with it", () => {
		const months = axisAt("months");
		const weeks = axisAt("weeks");
		const left = pickLeft({ axis: weeks, previous: months, centre: "2026-11-27", viewWidth: VIEW });
		expect(left).toBe(findLeft({ day: "2026-11-27", viewWidth: VIEW, axis: weeks }));
	});

	it("keeps today in view when another scale would push it out, the centre being a few weeks before today", () => {
		const months = axisAt("months");
		const weeks = axisAt("weeks");
		// At 5 px a day, 80 days is 400 px: today was in view at Months, 1600 px away at Weeks.
		const centre = "2026-09-12";
		const left = pickLeft({ axis: weeks, previous: months, centre, viewWidth: VIEW });
		expect(isShown({ left, todayLeft: weeks.todayLeft })).toBe(true);
		expect(findCentre({ left, viewWidth: VIEW, axis: weeks })).toBe("2026-12-01");
	});

	it("keeps the day the viewer scrolled to when today was already out of view", () => {
		const months = axisAt("months");
		const weeks = axisAt("weeks");
		const left = pickLeft({ axis: weeks, previous: months, centre: "2026-09-01", viewWidth: VIEW });
		expect(left).toBe(findLeft({ day: "2026-09-01", viewWidth: VIEW, axis: weeks }));
		expect(isShown({ left, todayLeft: weeks.todayLeft })).toBe(false);
	});
});
