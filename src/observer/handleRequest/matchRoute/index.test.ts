import { describe, expect, it } from "vitest";
import getAsset from "../../routes/getAsset/index.js";
import archiveSession from "../../routes/archiveSession/index.js";
import listArchived from "../../routes/listArchived/index.js";
import restoreSession from "../../routes/restoreSession/index.js";
import deleteSession from "../../routes/deleteSession/index.js";
import getEvents from "../../routes/getEvents/index.js";
import getFile from "../../routes/getFile/index.js";
import getIndex from "../../routes/getIndex/index.js";
import getStatus from "../../routes/getStatus/index.js";
import getSessionPage from "../../routes/getSessionPage/index.js";
import getBacklog from "../../routes/getBacklog/index.js";
import getEpics from "../../routes/getEpics/index.js";
import getRoadmap from "../../routes/getRoadmap/index.js";
import getSprint from "../../routes/getSprint/index.js";
import getTask from "../../routes/getTask/index.js";
import listProjects from "../../routes/listProjects/index.js";
import listSessions from "../../routes/listSessions/index.js";
import postEvent from "../../routes/postEvent/index.js";
import streamUpdates from "../../routes/streamUpdates/index.js";
import matchRoute from "./index.js";

describe("matchRoute — resolves every route", () => {
	it.each([
		{ method: "GET", pathname: "/", handler: getIndex, params: {}, readRoute: false, tokenAccess: "open-for-html" },
		{ method: "GET", pathname: "/p/proj-abcdef/s/abc-123", handler: getSessionPage, params: { project: "proj-abcdef", session: "abc-123" }, readRoute: false, tokenAccess: "open" },
		{ method: "GET", pathname: "/assets/page.js", handler: getAsset, params: { name: "page.js" }, readRoute: false, tokenAccess: "open" },
		{ method: "GET", pathname: "/api/projects", handler: listProjects, params: {}, readRoute: true, tokenAccess: "required" },
		{ method: "GET", pathname: "/api/projects/proj-abcdef/status", handler: getStatus, params: { project: "proj-abcdef" }, readRoute: true, tokenAccess: "required" },
		{ method: "GET", pathname: "/api/projects/proj-abcdef/events", handler: getEvents, params: { project: "proj-abcdef" }, readRoute: true, tokenAccess: "required" },
		{ method: "GET", pathname: "/api/projects/proj-abcdef/file", handler: getFile, params: { project: "proj-abcdef" }, readRoute: true, tokenAccess: "required" },
		{ method: "GET", pathname: "/api/projects/proj-abcdef/task/my-task", handler: getTask, params: { project: "proj-abcdef", slug: "my-task" }, readRoute: true, tokenAccess: "required" },
		{ method: "GET", pathname: "/api/projects/proj-abcdef/backlog", handler: getBacklog, params: { project: "proj-abcdef" }, readRoute: true, tokenAccess: "required" },
		{ method: "GET", pathname: "/api/projects/proj-abcdef/epics", handler: getEpics, params: { project: "proj-abcdef" }, readRoute: true, tokenAccess: "required" },
		{ method: "GET", pathname: "/api/projects/proj-abcdef/roadmap", handler: getRoadmap, params: { project: "proj-abcdef" }, readRoute: true, tokenAccess: "required" },
		{ method: "GET", pathname: "/api/projects/proj-abcdef/sprint/s3", handler: getSprint, params: { project: "proj-abcdef", name: "s3" }, readRoute: true, tokenAccess: "required" },
		{ method: "GET", pathname: "/api/projects/proj-abcdef/sessions", handler: listSessions, params: { project: "proj-abcdef" }, readRoute: true, tokenAccess: "required" },
		{ method: "POST", pathname: "/api/projects/proj-abcdef/sessions/abc-123/archive", handler: archiveSession, params: { project: "proj-abcdef", id: "abc-123" }, readRoute: true, tokenAccess: "required" },
	{ method: "GET", pathname: "/api/projects/proj-abcdef/archive", handler: listArchived, params: { project: "proj-abcdef" }, readRoute: true, tokenAccess: "required" },
	{ method: "POST", pathname: "/api/projects/proj-abcdef/archive/abc-123/restore", handler: restoreSession, params: { project: "proj-abcdef", id: "abc-123" }, readRoute: true, tokenAccess: "required" },
	{ method: "DELETE", pathname: "/api/projects/proj-abcdef/archive/abc-123", handler: deleteSession, params: { project: "proj-abcdef", id: "abc-123" }, readRoute: true, tokenAccess: "required" },
		{ method: "POST", pathname: "/api/events", handler: postEvent, params: {}, readRoute: false, tokenAccess: "required" },
		{ method: "GET", pathname: "/api/stream", handler: streamUpdates, params: {}, readRoute: true, tokenAccess: "required" },
	])("$method $pathname", ({ method, pathname, handler, params, readRoute, tokenAccess }) => {
		expect(matchRoute({ method, pathname })).toEqual({ kind: "route", handler, params, readRoute, tokenAccess });
	});

	it("passes an encoded traversal as a sprint name for the read to refuse", () => {
		const result = matchRoute({ method: "GET", pathname: "/api/projects/proj-abcdef/sprint/%2E%2E%2Fx" });

		expect(result).toEqual({ kind: "route", handler: getSprint, params: { project: "proj-abcdef", name: "../x" }, readRoute: true, tokenAccess: "required" });
	});

	it("decodes a param once", () => {
		const result = matchRoute({ method: "GET", pathname: "/api/projects/proj-abcdef/task/a%20b%2Fc" });

		expect(result).toMatchObject({ kind: "route", params: { project: "proj-abcdef", slug: "a b/c" } });
	});
});

describe("matchRoute — refusals", () => {
	it("answers 405 with the path's methods when only the method is wrong", () => {
		expect(matchRoute({ method: "PUT", pathname: "/api/projects/proj-abcdef/sessions" })).toEqual({
			kind: "method-not-allowed",
			allow: ["GET"],
		});
	});

	it("lists every method a path accepts", () => {
		expect(matchRoute({ method: "GET", pathname: "/api/projects/proj-abcdef/archive/abc" })).toEqual({
			kind: "method-not-allowed",
			allow: ["DELETE"],
		});
	});

	it("answers 405 for a POST to an asset", () => {
		expect(matchRoute({ method: "POST", pathname: "/assets/x" })).toEqual({ kind: "method-not-allowed", allow: ["GET"] });
	});

	it.each([
		"/nope",
		"/api",
		"/api/status",
		"/api/sessions",
		"/api/projects/proj-abcdef/status/",
		"/api/projects//status",
		"/api/projects/proj-abcdef/task/",
		"/api/projects/proj-abcdef/task/a/b",
		"/api/projects/%E0%A4%A/status",
	])(
		"%s is not found",
		(pathname) => {
			expect(matchRoute({ method: "GET", pathname })).toEqual({ kind: "not-found" });
		},
	);
});
