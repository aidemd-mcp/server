import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import findElements from "@/observer/page/__fixtures__/findElements/index.js";
import type { FilterOption } from "@/observer/page/types/index.js";
import FilterMenu from "./index.js";
import FilterPanel from "./FilterPanel/index.js";
import closeOnEscape from "./closeOnEscape/index.js";
import toggleChoice from "./toggleChoice/index.js";
import groupOptions from "./FilterPanel/groupOptions/index.js";

const OPTIONS: FilterOption[] = [
	{ value: "a", label: "Auth" },
	{ value: "b", label: "Billing" },
	{ value: "", label: "No epic" },
];

describe("FilterMenu", () => {
	it("names its button by the label, with the number of choices when any", () => {
		const none = renderToStaticMarkup(<FilterMenu label="Epic" options={OPTIONS} chosen={[]} onChange={() => undefined} />);
		expect(none).toMatch(/>Epic<span/);
		expect(none).toContain('aria-expanded="false"');
		const two = renderToStaticMarkup(<FilterMenu label="Epic" options={OPTIONS} chosen={["a", ""]} onChange={() => undefined} />);
		expect(two).toContain("Epic (2)");
	});

	it("draws no panel while closed", () => {
		const html = renderToStaticMarkup(<FilterMenu label="Epic" options={OPTIONS} chosen={[]} onChange={() => undefined} />);
		expect(html).not.toContain("<fieldset");
	});
});

describe("FilterPanel", () => {
	it("draws a fieldset with the label as its legend and one labelled checkbox per option", () => {
		const html = renderToStaticMarkup(<FilterPanel label="Epic" options={OPTIONS} chosen={["b"]} onChange={() => undefined} />);
		expect(html).toContain("<legend>Epic</legend>");
		expect(html.match(/type="checkbox"/g)).toHaveLength(3);
		expect(html).toMatch(/<label[^>]*><input[^>]*type="checkbox"[^>]*\/>Billing<\/label>/);
		expect(html.match(/checked=""/g)).toHaveLength(1);
		expect(html).toMatch(/checked=""[^>]*\/>Billing/);
	});

	it("nests grouped options under their own legends", () => {
		const grouped: FilterOption[] = [
			{ value: "e:backlog", label: "Backlog", group: "Epic status" },
			{ value: "s:planned", label: "Planned", group: "Sprint status" },
		];
		const html = renderToStaticMarkup(<FilterPanel label="Status" options={grouped} chosen={[]} onChange={() => undefined} />);
		expect(html).toContain("<legend>Epic status</legend>");
		expect(html).toContain("<legend>Sprint status</legend>");
		expect(html.match(/<fieldset/g)).toHaveLength(3);
	});

	it("calls onChange with the new list when a box is ticked", () => {
		const onChange = vi.fn();
		const tree = FilterPanel({ label: "Epic", options: OPTIONS, chosen: ["b"], onChange });
		const boxes = findElements({ node: tree, match: (element) => element.type === "input" });
		expect(boxes).toHaveLength(3);
		(boxes[0].props.onChange as () => void)();
		expect(onChange).toHaveBeenCalledWith(["a", "b"]);
		(boxes[1].props.onChange as () => void)();
		expect(onChange).toHaveBeenLastCalledWith([]);
	});
});

describe("toggleChoice", () => {
	it("adds in the options' order and removes", () => {
		expect(toggleChoice({ options: OPTIONS, chosen: [""], value: "a" })).toEqual(["a", ""]);
		expect(toggleChoice({ options: OPTIONS, chosen: ["a", ""], value: "" })).toEqual(["a"]);
	});
});

describe("groupOptions", () => {
	it("groups by first appearance and keeps ungrouped options together", () => {
		const groups = groupOptions([
			{ value: "1", label: "One", group: "G" },
			{ value: "2", label: "Two" },
			{ value: "3", label: "Three", group: "G" },
		]);
		expect(groups.map((group) => [group.name, group.options.map((option) => option.value)])).toEqual([
			["G", ["1", "3"]],
			[null, ["2"]],
		]);
	});
});

describe("closeOnEscape", () => {
	it("closes an open menu and stops the event", () => {
		const close = vi.fn();
		const stopPropagation = vi.fn();
		expect(closeOnEscape({ event: { key: "Escape", stopPropagation }, open: true, close })).toBe(true);
		expect(close).toHaveBeenCalledOnce();
		expect(stopPropagation).toHaveBeenCalledOnce();
	});

	it("leaves Escape on a closed menu and any other key alone", () => {
		const close = vi.fn();
		const stopPropagation = vi.fn();
		expect(closeOnEscape({ event: { key: "Escape", stopPropagation }, open: false, close })).toBe(false);
		expect(closeOnEscape({ event: { key: "a", stopPropagation }, open: true, close })).toBe(false);
		expect(close).not.toHaveBeenCalled();
		expect(stopPropagation).not.toHaveBeenCalled();
	});
});
