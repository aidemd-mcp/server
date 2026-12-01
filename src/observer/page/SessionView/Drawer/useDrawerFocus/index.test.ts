import { Text } from "ink";
import { render } from "ink-testing-library";
import { createElement } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import useDrawerFocus from "./index.js";

/** An element fake: records focus calls and says whether it is still on the page. */
function makeElement({ connected = true }: { connected?: boolean } = {}) {
	return { focus: vi.fn(), isConnected: connected };
}

function mount(target: { current: { focus(): void } | null }) {
	function Probe() {
		useDrawerFocus({ target, title: { current: null }, itemKey: "k" });
		return createElement(Text, null, "open");
	}
	return render(createElement(Probe));
}

afterEach(() => {
	vi.unstubAllGlobals();
});

describe("useDrawerFocus", () => {
	it("moves focus to the target on open and back to the opener on close", () => {
		const opener = makeElement();
		vi.stubGlobal("document", { activeElement: opener });
		const target = { current: makeElement() };

		const view = mount(target);
		expect(target.current.focus).toHaveBeenCalledTimes(1);
		expect(opener.focus).not.toHaveBeenCalled();

		view.unmount();
		expect(opener.focus).toHaveBeenCalledTimes(1);
		expect(opener.focus).toHaveBeenCalledWith({ preventScroll: true });
	});

	it("moves focus to the title, without scrolling, when an item opens after focusTitleNext", () => {
		vi.stubGlobal("document", { activeElement: null });
		const title = { current: makeElement() };
		const latest: { focusTitleNext: (() => void) | null } = { focusTitleNext: null };
		function Probe({ itemKey }: { itemKey: string }) {
			latest.focusTitleNext = useDrawerFocus({ target: { current: null }, title, itemKey }).focusTitleNext;
			return createElement(Text, null, itemKey);
		}
		const view = render(createElement(Probe, { itemKey: "task:a" }));
		expect(title.current.focus).not.toHaveBeenCalled();

		latest.focusTitleNext?.();
		view.rerender(createElement(Probe, { itemKey: "task:b" }));
		expect(title.current.focus).toHaveBeenCalledTimes(1);
		expect(title.current.focus).toHaveBeenCalledWith({ preventScroll: true });

		view.rerender(createElement(Probe, { itemKey: "task:c" }));
		expect(title.current.focus).toHaveBeenCalledTimes(1);
		view.unmount();
	});

	it("leaves focus alone when the opener is gone from the page by close", () => {
		const opener = makeElement({ connected: false });
		vi.stubGlobal("document", { activeElement: opener });

		const view = mount({ current: makeElement() });
		view.unmount();
		expect(opener.focus).not.toHaveBeenCalled();
	});

	it("copes with no opener and with a target that is not there yet", () => {
		vi.stubGlobal("document", { activeElement: null });

		const view = mount({ current: null });
		expect(() => view.unmount()).not.toThrow();
	});
});
