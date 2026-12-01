import useFetched from "@/observer/page/shared/useFetched/index.js";
import type { DrawerContext, DrawerItem, DrawerModel, DrawerSource, Fetched } from "@/observer/page/types/index.js";
import buildDrawer from "@/observer/page/SessionView/Drawer/buildDrawer/index.js";
import buildFailureDrawer from "@/observer/page/SessionView/Drawer/buildFailureDrawer/index.js";
import loadDrawerSource from "@/observer/page/SessionView/Drawer/loadDrawerSource/index.js";
import planDrawerFetch from "@/observer/page/SessionView/Drawer/planDrawerFetch/index.js";
import useLiveRead from "@/observer/page/SessionView/shared/useLiveRead/index.js";

const NOTHING_FETCHED: DrawerSource = { type: "none" };

/**
 * Fetches what an item needs (its files read in parallel, or its task) through the JSON API and
 * builds its drawer. The texts load once per opened item and are built again on every render, so the
 * counts, alignment and `working now` stay live while the text is the one read on open. A sprint is
 * the exception: it reads through `useLiveRead`, keyed by project and name, and again each time the
 * status frame's `generatedAt` moves (at most once every 2 000 ms), keeping its last data while it
 * re-reads and after a failed read. A failed read is a ready drawer holding the observer's message,
 * never an error state. Items that need nothing, and events (whose verdict todo, when there is one,
 * joins when it arrives), are ready at once; the rest are `loading` until their files arrive.
 */
export default function useDrawerModel({ item, context }: { item: DrawerItem; context: DrawerContext }): Fetched<DrawerModel> {
	const plan = planDrawerFetch({ item, context });
	const fetched = useFetched<DrawerSource>({
		key: JSON.stringify(plan),
		load: plan.type === "none" || plan.type === "sprint" ? null : () => loadDrawerSource({ plan, token: context.token, projectKey: context.projectKey }),
	});
	const sprint = useLiveRead<DrawerSource>({
		key: plan.type === "sprint" ? JSON.stringify([context.projectKey, plan.name]) : null,
		load: () => loadDrawerSource({ plan, token: context.token, projectKey: context.projectKey }),
		refreshAt: context.status?.generatedAt ?? null,
	});

	if (plan.type === "none") return { state: "ready", data: buildDrawer({ item, source: NOTHING_FETCHED, context }) };
	if (plan.type === "sprint") {
		const held = sprint.state === "ready" || sprint.state === "error" ? sprint.data : null;
		if (held !== null) return { state: "ready", data: buildDrawer({ item, source: held, context }) };
		if (sprint.state === "error") return { state: "ready", data: buildFailureDrawer({ item, message: sprint.message, context }) };
		return { state: "loading" };
	}
	if (fetched.state === "ready") return { state: "ready", data: buildDrawer({ item, source: fetched.data, context }) };
	if (fetched.state === "error") return { state: "ready", data: buildFailureDrawer({ item, message: fetched.message, context }) };
	if (item.kind === "event") return { state: "ready", data: buildDrawer({ item, source: NOTHING_FETCHED, context }) };
	return fetched;
}
