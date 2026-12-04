import { Text } from "ink";
import { render } from "ink-testing-library";
import { createElement } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import useDismiss from "./index.js";

type Listener = (event: unknown) => void;

/** A `document` fake that records listeners by type and lets a test fire events at them. */
function stubDocument() {
	const listeners = new Map<string, Set<Listener>>();
	const setFor = (type: string): Set<Listener> => {
		const existing = listeners.get(type);
		if (existing !== undefined) return existing;
		const created = new Set<Listener>();
		listeners.set(type, created);
		return created;
	};
	vi.stubGlobal("document", {
		addEventListener: (type: string, listener: Listener) => void setFor(type).add(listener),
		removeEventListener: (type: string, listener: Listener) => void setFor(type).delete(listener),
	});
	return {
		count: () => [...listeners.values()].reduce((sum, set) => sum + set.size, 0),
		fire: (type: string, event: unknown) => {
			for (const listener of [...setFor(type)]) listener(event);
		},
	};
}

function mount({ open, inside }: { open: boolean; inside: unknown }) {
	const onDismiss = vi.fn();
	const focus = vi.fn();
	const rootRef = { current: { contains: (node: unknown) => node === inside } as unknown as HTMLElement };
	const returnFocusRef = { current: { focus } as unknown as HTMLElement };
	function Probe() {
		useDismiss({ open, rootRef, returnFocusRef, onDismiss });
		return createElement(Text, null, "x");
	}
	const view = render(createElement(Probe));
	return { view, onDismiss, focus };
}

afterEach(() => {
	vi.unstubAllGlobals();
});

describe("useDismiss", () => {
	it("listens to nothing while closed", () => {
		const doc = stubDocument();
		const probe = mount({ open: false, inside: null });
		expect(doc.count()).toBe(0);
		probe.view.unmount();
	});

	it("dismisses on Escape and returns focus to the opener", () => {
		const doc = stubDocument();
		const probe = mount({ open: true, inside: null });
		doc.fire("keydown", { key: "Enter" });
		expect(probe.onDismiss).not.toHaveBeenCalled();
		doc.fire("keydown", { key: "Escape" });
		expect(probe.onDismiss).toHaveBeenCalledTimes(1);
		expect(probe.focus).toHaveBeenCalledTimes(1);
		probe.view.unmount();
	});

	it("dismisses on a press outside the root, not inside it", () => {
		const doc = stubDocument();
		const inside = {};
		const probe = mount({ open: true, inside });
		doc.fire("mousedown", { target: inside });
		expect(probe.onDismiss).not.toHaveBeenCalled();
		doc.fire("mousedown", { target: {} });
		expect(probe.onDismiss).toHaveBeenCalledTimes(1);
		expect(probe.focus).toHaveBeenCalledTimes(1);
		probe.view.unmount();
	});

	it("removes its listeners on unmount", () => {
		const doc = stubDocument();
		const probe = mount({ open: true, inside: null });
		expect(doc.count()).toBe(2);
		probe.view.unmount();
		expect(doc.count()).toBe(0);
	});
});
