import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/observer/page/api/requestJson/index.js", () => ({ default: vi.fn() }));

import requestJson from "@/observer/page/api/requestJson/index.js";
import fetchSprint from "./index.js";

const request = requestJson as ReturnType<typeof vi.fn>;

beforeEach(() => {
	vi.clearAllMocks();
});

describe("fetchSprint", () => {
	it("asks for the encoded sprint name inside the project with the link's token", async () => {
		request.mockResolvedValue({ ok: true, data: {} });

		await fetchSprint({ token: "tok", projectKey: "my app-1a2b3c", name: "2026.12 a/b" });

		expect(request).toHaveBeenCalledWith({ path: "/api/projects/my%20app-1a2b3c/sprint/2026.12%20a%2Fb", token: "tok" });
	});

	it("passes the result through untouched, failure included", async () => {
		const failure = { ok: false, status: 404, message: "No such sprint" };
		request.mockResolvedValue(failure);

		expect(await fetchSprint({ token: "tok", projectKey: "k", name: "s" })).toBe(failure);
	});
});
