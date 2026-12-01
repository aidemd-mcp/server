import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import findElements from "@/observer/page/__fixtures__/findElements/index.js";
import makeRoadmapView from "@/observer/page/__fixtures__/makeRoadmapView/index.js";
import type { TimelineModel } from "@/observer/page/types/index.js";
import Controls from "./index.js";

const OPTIONS: TimelineModel["options"] = {
	epics: [{ slug: "auth", title: "Authentication" }],
	hasNoEpic: true,
	sprints: ["s3", "s4"],
};

function pick(tree: ReturnType<typeof Controls>, text: string) {
	const found = findElements({ node: tree, match: (element) => element.type === "button" && element.props.children === text });
	return found[0]?.props.onClick as () => void;
}

function findMenu(tree: ReturnType<typeof Controls>, label: string) {
	return findElements({ node: tree, match: (element) => element.props.label === label && Array.isArray(element.props.options) })[0];
}

describe("Controls", () => {
	it("draws the Hierarchy and Scale segments with the chosen ones pressed, and the three menus", () => {
		const html = renderToStaticMarkup(<Controls view={makeRoadmapView()} options={OPTIONS} hidden={0} narrow={false} onChange={() => undefined} />);
		expect(html).toContain('role="group" aria-label="Hierarchy"');
		expect(html).toMatch(/aria-pressed="true">Epics</);
		expect(html).toMatch(/aria-pressed="false">Epics and sprints</);
		expect(html).toContain('role="group" aria-label="Scale"');
		expect(html).toMatch(/aria-pressed="true">Months</);
		expect(html).toMatch(/aria-pressed="false">Weeks</);
		expect(html).toMatch(/aria-pressed="false">Quarters</);
		for (const label of ["Status", "Epic", "Sprint"]) expect(html).toContain(label);
		expect(html).not.toContain("rows hidden");
		expect(html).not.toContain('type="range"');
	});

	it("picking a hierarchy sets it and clears the single toggles", () => {
		const onChange = vi.fn();
		const view = makeRoadmapView({ toggled: { auth: true } });
		pick(Controls({ view, options: OPTIONS, hidden: 0, narrow: false, onChange }), "Epics and sprints")();
		expect(onChange).toHaveBeenCalledWith({ ...view, hierarchy: "sprints", toggled: {} });
	});

	it("picking a scale changes only the scale", () => {
		const onChange = vi.fn();
		const view = makeRoadmapView({ toggled: { auth: true } });
		pick(Controls({ view, options: OPTIONS, hidden: 0, narrow: false, onChange }), "Weeks")();
		expect(onChange).toHaveBeenCalledWith({ ...view, scale: "weeks" });
	});

	it("lists Epic status and Sprint status as two groups in the Status menu, ticking what is on", () => {
		const status = findMenu(Controls({ view: makeRoadmapView(), options: OPTIONS, hidden: 0, narrow: false, onChange: () => undefined }), "Status");
		const options = status?.props.options as { value: string; label: string; group: string }[];
		expect(options.filter((option) => option.group === "Epic status").map((option) => option.label)).toEqual(["Backlog", "In Progress", "Done"]);
		expect(options.filter((option) => option.group === "Sprint status").map((option) => option.label)).toEqual(["Planned", "Active", "Closed", "Unknown status"]);
		expect(status?.props.chosen).toEqual(["epic:backlog", "epic:in-progress", "sprint:planned", "sprint:active", "sprint:closed", "sprint:unknown"]);
	});

	it("turning a status on or off changes only the two status lists", () => {
		const onChange = vi.fn();
		const view = makeRoadmapView();
		const status = findMenu(Controls({ view, options: OPTIONS, hidden: 0, narrow: false, onChange }), "Status");
		(status?.props.onChange as (chosen: string[]) => void)(["epic:backlog", "epic:done", "sprint:active"]);
		expect(onChange).toHaveBeenCalledWith({ ...view, epicStatuses: ["backlog", "done"], sprintStatuses: ["active"] });
	});

	it("offers the epics' titles then No epic, and the sprint names", () => {
		const tree = Controls({ view: makeRoadmapView(), options: OPTIONS, hidden: 0, narrow: false, onChange: () => undefined });
		expect(findMenu(tree, "Epic")?.props.options).toEqual([
			{ value: "auth", label: "Authentication" },
			{ value: "", label: "No epic" },
		]);
		expect(findMenu(tree, "Sprint")?.props.options).toEqual([
			{ value: "s3", label: "s3" },
			{ value: "s4", label: "s4" },
		]);
	});

	it("says `1 row hidden` in the singular for a single row", () => {
		const html = renderToStaticMarkup(<Controls view={makeRoadmapView()} options={OPTIONS} hidden={1} narrow={false} onChange={() => undefined} />);
		expect(html).toContain("1 row hidden");
		expect(html).not.toContain("1 rows hidden");
	});

	it("says how many rows are hidden, and Show all turns every status on and clears both choices", () => {
		const html = renderToStaticMarkup(<Controls view={makeRoadmapView()} options={OPTIONS} hidden={3} narrow={false} onChange={() => undefined} />);
		expect(html).toContain("3 rows hidden");
		const onChange = vi.fn();
		const view = makeRoadmapView({ hierarchy: "sprints", toggled: { auth: false }, scale: "weeks", epics: ["auth"], sprints: ["s4"] });
		pick(Controls({ view, options: OPTIONS, hidden: 3, narrow: false, onChange }), "Show all")();
		expect(onChange).toHaveBeenCalledWith({
			...view,
			epicStatuses: ["backlog", "in-progress", "done"],
			sprintStatuses: ["planned", "active", "closed", "unknown"],
			epics: [],
			sprints: [],
		});
	});

	it("puts the controls behind one View button on a phone, numbered by the narrowed filters", () => {
		const narrowed = renderToStaticMarkup(<Controls view={makeRoadmapView({ epics: ["auth"] })} options={OPTIONS} hidden={0} narrow onChange={() => undefined} />);
		expect(narrowed).toContain("View (2)");
		expect(narrowed).not.toContain("Hierarchy");
		const plain = renderToStaticMarkup(
			<Controls view={makeRoadmapView({ epicStatuses: ["backlog", "in-progress", "done"] })} options={OPTIONS} hidden={0} narrow onChange={() => undefined} />,
		);
		expect(plain).toMatch(/>View<span/);
	});
});
