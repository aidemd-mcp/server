import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import findElements from "@/observer/page/__fixtures__/findElements/index.js";
import BackLink from "./index.js";

describe("BackLink", () => {
	it("is a link button named Back to the sprint", () => {
		expect(renderToStaticMarkup(<BackLink from={{ name: "s4", epic: "auth" }} onOpen={() => undefined} />)).toBe('<button type="button" class="av-linkbtn d-back">Back to s4</button>');
	});

	it.each([
		["an epic", { name: "s4", epic: "auth" }, { kind: "sprint", name: "s4", epic: "auth" }],
		["No epic", { name: "s4", epic: null }, { kind: "sprint", name: "s4", epic: null }],
		["no epic given", { name: "s4" }, { kind: "sprint", name: "s4" }],
	])("opens the sprint again with %s, and calls nothing else", (_label, from, expected) => {
		const onOpen = vi.fn();
		const [button] = findElements({ node: BackLink({ from, onOpen }), match: (element) => element.type === "button" });
		(button!.props.onClick as () => void)();
		expect(onOpen).toHaveBeenCalledTimes(1);
		expect(onOpen).toHaveBeenCalledWith(expected);
		expect(onOpen.mock.calls[0]![0]).not.toHaveProperty("from");
	});
});
