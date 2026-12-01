import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import ViewSheet from "./index.js";

describe("ViewSheet", () => {
	it("is one View button, collapsed, with no number when no filter is on", () => {
		const html = renderToStaticMarkup(
			<ViewSheet active={0}>
				<span>controls</span>
			</ViewSheet>,
		);
		expect(html.match(/<button /g)).toHaveLength(1);
		expect(html).toContain('aria-expanded="false"');
		expect(html).toMatch(/>View<span/);
		expect(html).not.toContain("controls");
	});

	it("says how many filters are on", () => {
		const html = renderToStaticMarkup(<ViewSheet active={3}>{null}</ViewSheet>);
		expect(html).toContain("View (3)");
	});
});
