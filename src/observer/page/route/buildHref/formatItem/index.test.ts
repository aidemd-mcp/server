import { describe, expect, it } from "vitest";
import type { DrawerItem } from "@/observer/page/types/index.js";
import parseItem from "@/observer/page/route/parseItem/index.js";
import formatItem from "./index.js";

describe("formatItem", () => {
	it.each<[DrawerItem, string]>([
		[{ kind: "module", folder: "src/tools/score" }, "module:src/tools/score"],
		[{ kind: "task", slug: "fix-login" }, "task:fix-login"],
		[{ kind: "file", path: "src/a/plan.aide" }, "file:src/a/plan.aide"],
		[{ kind: "event", sessionId: "s1", seq: 12 }, "event:s1:12"],
		[{ kind: "sprint", name: "s4" }, "sprint:s4"],
		[{ kind: "sprint", name: "s4", epic: "auth" }, "sprint:s4/auth"],
		[{ kind: "sprint", name: "s4", epic: null }, "sprint:s4/"],
		[{ kind: "task", slug: "fix-login", from: { name: "s4", epic: "auth" } }, "task:fix-login"],
	])("writes %j as %s", (item, text) => {
		expect(formatItem(item)).toBe(text);
	});

	it.each<DrawerItem>([
		{ kind: "sprint", name: "s4" },
		{ kind: "sprint", name: "2026.12-a", epic: "auth" },
		{ kind: "sprint", name: "s 4 & more", epic: null },
		{ kind: "sprint", name: "s4", epic: "éclair" },
	])("round-trips %j through parseItem, encoded links included", (item) => {
		const encoded = encodeURIComponent(formatItem(item));
		expect(parseItem(decodeURIComponent(encoded))).toEqual(item);
	});
});
