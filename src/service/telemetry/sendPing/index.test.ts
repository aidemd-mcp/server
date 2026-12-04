import { describe, it, expect, vi, beforeEach } from "vitest";
import type { DecidedBy, TelemetrySetting, UsagePayload } from "@/service/telemetry/types/index.js";

const state = vi.hoisted(() => ({
	setting: {} as TelemetrySetting,
	decideWith: (() => ({ allowed: true, decidedBy: "setting-on" })) as (call: number) => { allowed: boolean; decidedBy: DecidedBy },
	decideCalls: 0,
	order: [] as string[],
	claimError: null as Error | null,
	alreadyClaimed: [] as string[],
	onDecide: null as null | (() => void),
}));

vi.mock("@/service/telemetry/consent/readSetting/index.js", () => ({
	default: async () => ({ ...state.setting }),
}));
vi.mock("@/service/telemetry/consent/decide/index.js", () => ({
	default: async () => {
		state.decideCalls += 1;
		state.onDecide?.();
		return state.decideWith(state.decideCalls);
	},
}));
vi.mock("@/service/telemetry/consent/claimDay/index.js", () => ({
	default: async ({ day }: { day: string }) => {
		if (state.claimError !== null) throw state.claimError;
		state.order.push(`claim:${day}`);
		if (state.alreadyClaimed.includes(day)) return { claimed: false };
		const last = state.setting.lastHandledDay;
		if (last === null || day > last) state.setting.lastHandledDay = day;
		return { claimed: true };
	},
}));

import sendPing from "./index.js";

const TODAY = "2026-12-10";
const ok = { allowed: true, decidedBy: "setting-on" } as const;

const setting = (over: Partial<TelemetrySetting> = {}): TelemetrySetting => ({
	version: 1,
	noticeShownAt: "2026-11-01T00:00:00.000Z",
	enabled: true,
	enabledSince: "2026-11-01",
	disabledBy: null,
	installId: "install-1",
	lastHandledDay: "2026-12-05",
	...over,
});

const payloadFor = (day: string, empty = false): UsagePayload =>
	({
		schema: 1,
		installId: "install-1",
		day,
		sessions: empty ? 0 : 2,
		toolCalls: { aide_read: empty ? 0 : 3 },
	}) as unknown as UsagePayload;

const composer = (emptyDays: string[] = []) =>
	vi.fn(async ({ day }: { day: string }) => {
		state.order.push(`compose:${day}`);
		return payloadFor(day, emptyDays.includes(day));
	});

const poster = (failDays: string[] = []) =>
	vi.fn(async ({ payload }: { payload: UsagePayload }) => {
		state.order.push(`post:${payload.day}`);
		return failDays.includes(payload.day)
			? { error: { code: "TIMEOUT" as const, message: "slow" } }
			: { data: { status: 200 } };
	});

const run = (compose: ReturnType<typeof composer>, post: ReturnType<typeof poster>) =>
	sendPing({
		today: TODAY,
		interactive: true,
		compose: compose as never,
		post: post as never,
	});

beforeEach(() => {
	state.setting = setting();
	state.decideWith = () => ok;
	state.decideCalls = 0;
	state.order = [];
	state.claimError = null;
	state.alreadyClaimed = [];
	state.onDecide = null;
});

describe("sendPing", () => {
	it("records the claim before the post for every sent day, oldest first", async () => {
		const report = await run(composer(), poster());

		expect(report.stoppedBy).toBeNull();
		expect(report.days).toEqual([
			{ day: "2026-12-06", outcome: "sent" },
			{ day: "2026-12-07", outcome: "sent" },
			{ day: "2026-12-08", outcome: "sent" },
			{ day: "2026-12-09", outcome: "sent" },
		]);
		for (const day of ["2026-12-06", "2026-12-07", "2026-12-08", "2026-12-09"]) {
			expect(state.order.indexOf(`claim:${day}`)).toBeLessThan(state.order.indexOf(`post:${day}`));
		}
	});

	it("asks consent before every day, catch-up days included", async () => {
		await run(composer(), poster());

		expect(state.decideCalls).toBe(4);
	});

	it("claims the remaining days unsent, composing nothing, once the setting turns off", async () => {
		state.setting = setting({ lastHandledDay: "2026-12-02" }); // seven days due
		state.decideWith = (call) => (call <= 2 ? ok : { allowed: false, decidedBy: "setting-off" });
		const compose = composer();
		const post = poster();

		const report = await run(compose, post);

		expect(report.days.map((entry) => entry.outcome)).toEqual(["sent", "sent", "switched-off", "switched-off", "switched-off", "switched-off", "switched-off"]);
		expect(compose).toHaveBeenCalledTimes(2);
		expect(post).toHaveBeenCalledTimes(2);
		expect(state.setting.lastHandledDay).toBe("2026-12-09");
	});

	it.each(["do-not-track", "aidemd-disabled", "ci"] as const)("claims the day unsent when consent says %s", async (decidedBy) => {
		state.decideWith = () => ({ allowed: false, decidedBy });
		const post = poster();

		const report = await run(composer(), post);

		expect(report.days.every((entry) => entry.outcome === "switched-off")).toBe(true);
		expect(post).not.toHaveBeenCalled();
	});

	it.each(["notice-this-run", "notice-not-shown", "non-interactive"] as const)(
		"stops without claiming or composing when consent says %s",
		async (decidedBy) => {
			state.decideWith = () => ({ allowed: false, decidedBy });
			const compose = composer();
			const post = poster();

			const report = await run(compose, post);

			expect(report).toEqual({ days: [], stoppedBy: decidedBy });
			expect(state.setting.lastHandledDay).toBe("2026-12-05");
			expect(compose).not.toHaveBeenCalled();
			expect(post).not.toHaveBeenCalled();
		},
	);

	it("claims an empty day and does not post it", async () => {
		const post = poster();

		const report = await run(composer(["2026-12-07"]), post);

		expect(report.days[1]).toEqual({ day: "2026-12-07", outcome: "empty" });
		expect(post).toHaveBeenCalledTimes(3);
		expect(state.order).toContain("claim:2026-12-07");
		expect(state.order).not.toContain("post:2026-12-07");
	});

	it("leaves a failed day claimed and still sends the next day", async () => {
		const report = await run(composer(), poster(["2026-12-07"]));

		expect(report.days.map((entry) => entry.outcome)).toEqual(["sent", "failed", "sent", "sent"]);
		expect(state.order).toContain("claim:2026-12-07");
		expect(state.order.filter((step) => step === "post:2026-12-07")).toHaveLength(1);
	});

	it("skips a day another process already claimed: no post, not counted", async () => {
		state.alreadyClaimed = ["2026-12-07"];
		const post = poster();

		const report = await run(composer(), post);

		expect(report.stoppedBy).toBeNull();
		expect(report.days.map((entry) => entry.day)).toEqual(["2026-12-06", "2026-12-08", "2026-12-09"]);
		expect(post).toHaveBeenCalledTimes(3);
		expect(state.order).toContain("claim:2026-12-07");
		expect(state.order).not.toContain("post:2026-12-07");
	});

	it("stops with claim-failed and posts nothing when the claim rejects", async () => {
		state.claimError = new Error("disk full");
		const post = poster();

		const report = await run(composer(), post);

		expect(report).toEqual({ days: [], stoppedBy: "claim-failed" });
		expect(post).not.toHaveBeenCalled();
	});

	it("stops with compose-failed and claims nothing when compose rejects", async () => {
		const compose = vi.fn(async () => {
			throw new Error("unreadable");
		});
		const post = poster();

		const report = await sendPing({ today: TODAY, interactive: true, compose: compose as never, post: post as never });

		expect(report).toEqual({ days: [], stoppedBy: "compose-failed" });
		expect(state.setting.lastHandledDay).toBe("2026-12-05");
		expect(post).not.toHaveBeenCalled();
	});

	it("stops as notice-not-shown when there is no install id", async () => {
		state.setting = setting({ installId: null });
		const compose = composer();

		const report = await run(compose, poster());

		expect(report).toEqual({ days: [], stoppedBy: "notice-not-shown" });
		expect(compose).not.toHaveBeenCalled();
	});

	it("never overlaps posts: the next post starts only after the previous resolves", async () => {
		const events: string[] = [];
		const post = vi.fn(async ({ payload }: { payload: UsagePayload }) => {
			events.push(`start:${payload.day}`);
			await new Promise((resolve) => setTimeout(resolve, 5));
			events.push(`end:${payload.day}`);
			return { data: { status: 200 } };
		});

		await run(composer(), post as never);

		expect(events).toEqual([
			"start:2026-12-06", "end:2026-12-06",
			"start:2026-12-07", "end:2026-12-07",
			"start:2026-12-08", "end:2026-12-08",
			"start:2026-12-09", "end:2026-12-09",
		]);
	});

	it("skips a day that a mid-loop turn-on put at or before the new enabledSince", async () => {
		state.onDecide = () => {
			if (state.decideCalls === 1) state.setting.enabledSince = "2026-12-08";
		};
		const compose = composer();

		const report = await run(compose, poster());

		expect(report.days.map((entry) => entry.day)).toEqual(["2026-12-06", "2026-12-09"]);
	});

	it("makes no decide, compose or post call when every candidate is already handled", async () => {
		state.setting = setting({ lastHandledDay: "2026-12-09" });
		const compose = composer();
		const post = poster();

		const report = await run(compose, post);

		expect(report).toEqual({ days: [], stoppedBy: null });
		expect(state.decideCalls).toBe(0);
		expect(compose).not.toHaveBeenCalled();
		expect(post).not.toHaveBeenCalled();
	});
});
