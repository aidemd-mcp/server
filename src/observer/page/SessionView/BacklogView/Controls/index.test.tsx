import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import findElements from "@/observer/page/__fixtures__/findElements/index.js";
import type { BacklogViewState, FilterOption } from "@/observer/page/types/index.js";
import Controls from "./index.js";

const OPTIONS: FilterOption[] = [
	{ value: "auth", label: "Authentication" },
	{ value: "", label: "No epic" },
];
const VIEW: BacklogViewState = { epics: ["auth"], sort: "created" };

describe("Controls", () => {
	it("draws the Epic menu with its count and a Sort group with the chosen sort pressed", () => {
		const html = renderToStaticMarkup(<Controls view={VIEW} options={OPTIONS} hidden={0} narrow={false} onChange={() => undefined} />);
		expect(html).toContain("Epic (1)");
		expect(html).toContain('role="group" aria-label="Sort"');
		expect(html).toMatch(/aria-pressed="true">Created</);
		expect(html).toMatch(/aria-pressed="false">Priority</);
		expect(html).not.toContain("rows hidden");
		expect(html).not.toContain("Show all");
	});

	it("says how many rows are hidden and offers Show all", () => {
		const html = renderToStaticMarkup(<Controls view={VIEW} options={OPTIONS} hidden={4} narrow={false} onChange={() => undefined} />);
		expect(html).toContain("4 rows hidden");
		expect(html).toContain("Show all");
	});

	it("says `1 row hidden` in the singular for a single row", () => {
		const html = renderToStaticMarkup(<Controls view={VIEW} options={OPTIONS} hidden={1} narrow={false} onChange={() => undefined} />);
		expect(html).toContain("1 row hidden");
		expect(html).not.toContain("1 rows hidden");
	});

	it("changes the sort and keeps the epics", () => {
		const onChange = vi.fn();
		const tree = Controls({ view: VIEW, options: OPTIONS, hidden: 0, narrow: false, onChange });
		const buttons = findElements({ node: tree, match: (element) => element.type === "button" });
		const priority = buttons.find((button) => button.props["aria-pressed"] === false);
		(priority?.props.onClick as () => void)();
		expect(onChange).toHaveBeenCalledWith({ epics: ["auth"], sort: "priority" });
	});

	it("resets the epic filter with Show all and keeps the sort", () => {
		const onChange = vi.fn();
		const view: BacklogViewState = { epics: ["auth"], sort: "priority" };
		const tree = Controls({ view, options: OPTIONS, hidden: 2, narrow: false, onChange });
		const buttons = findElements({ node: tree, match: (element) => element.props.children === "Show all" });
		(buttons[0]?.props.onClick as () => void)();
		expect(onChange).toHaveBeenCalledWith({ epics: [], sort: "priority" });
	});

	it("puts the controls behind one View button on a phone, numbered by the narrowed filters", () => {
		const narrowed = renderToStaticMarkup(<Controls view={VIEW} options={OPTIONS} hidden={0} narrow onChange={() => undefined} />);
		expect(narrowed).toContain("View (1)");
		expect(narrowed).not.toContain("Sort");
		const plain = renderToStaticMarkup(<Controls view={{ epics: [], sort: "priority" }} options={OPTIONS} hidden={0} narrow onChange={() => undefined} />);
		expect(plain).toMatch(/>View<span/);
	});
});
