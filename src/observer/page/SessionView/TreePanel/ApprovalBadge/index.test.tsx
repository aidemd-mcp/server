import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import ApprovalBadge from "./index.js";

describe("ApprovalBadge", () => {
	it.each([
		["proposed", "av-badge warn", "i-gate", "Proposed"],
		["unreadable", "av-badge danger", "i-fail", "Approval unreadable"],
	] as ["proposed" | "unreadable", string, string, string][])("%s is the %s badge with the %s glyph and the word %s", (approval, className, glyph, word) => {
		expect(renderToStaticMarkup(<ApprovalBadge approval={approval} />)).toBe(
			`<span class="${className}"><span class="ic ${glyph}" aria-hidden="true"></span>${word}</span>`,
		);
	});
});
