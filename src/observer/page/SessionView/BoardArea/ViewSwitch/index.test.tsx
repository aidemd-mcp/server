import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import ViewSwitch from "./index.js";

describe("ViewSwitch", () => {
	const html = renderToStaticMarkup(<ViewSwitch view="epics" onView={() => undefined} />);

	it("draws four buttons in a group labelled Board view", () => {
		expect(html).toContain('role="group" aria-label="Board view"');
		expect(html.match(/<button /g)).toHaveLength(4);
		for (const label of ["Board", "Backlog", "Epics", "Roadmap"]) expect(html).toContain(`>${label}</button>`);
	});

	it("marks only the selected view as pressed", () => {
		expect(html.match(/aria-pressed="true"/g)).toHaveLength(1);
		expect(html).toMatch(/aria-pressed="true">Epics</);
	});
});
