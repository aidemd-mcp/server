import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { mkdtemp, readdir, readFile, rm, writeFile, mkdir } from "node:fs/promises";
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import path from "node:path";

vi.mock("node:os", async (importOriginal) => {
	const actual = await importOriginal<typeof import("node:os")>();
	return { ...actual, homedir: vi.fn(() => actual.homedir()) };
});
vi.mock("@/util/isProcessRunning/index.js", () => ({ default: vi.fn(() => true) }));

import resolve from "@/util/runtimePaths/resolve/index.js";
import create from "@/util/runtimePaths/create/index.js";
import writeEndedMark from "@/service/observer/event/shared/writeEndedMark/index.js";
import resolveRoot from "@/util/runtimePaths/resolveRoot/index.js";
import resolveEventLog from "@/util/runtimePaths/resolveEventLog/index.js";
import type { ObserverEvent } from "@/service/observer/event/shared/schema/index.js";

type Move = typeof import("./index.js").default;
type Record = typeof import("../index.js").default;
type GetSession = typeof import("../session/index.js").default;

let move: Move;
let record: Record;
let getSession: GetSession;
let home: string;
let appData: string;
let project: string;
let server: Server;
let received: string[];
let atRequest: (body: string) => Promise<void>;

async function writeObserverRecord(): Promise<void> {
	const paths = resolveRoot();
	await mkdir(paths.root, { recursive: true });
	const address = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
	await writeFile(paths.observerFile, JSON.stringify({ address, token: "t", pid: process.pid, version: "1.0.0" }));
}

async function readLines(): Promise<string[]> {
	const file = resolveEventLog({ projectRoot: project, sessionId: getSession().sessionId });
	const content = await readFile(file, "utf-8");
	return content.split("\n").filter((line) => line !== "");
}

beforeEach(async () => {
	vi.resetModules();
	move = (await import("./index.js")).default;
	record = (await import("../index.js")).default;
	getSession = (await import("../session/index.js")).default;

	home = await mkdtemp(path.join(tmpdir(), "aide-move-home-"));
	appData = await mkdtemp(path.join(tmpdir(), "aide-move-appdata-"));
	project = await mkdtemp(path.join(tmpdir(), "aide-move-project-"));
	vi.mocked((await import("node:os")).homedir).mockReturnValue(home);
	vi.stubEnv("AIDEMD_HOME", path.join(appData, "aidemd"));

	received = [];
	atRequest = async () => {};
	server = createServer((request, response) => {
		const chunks: Buffer[] = [];
		request.on("data", (chunk: Buffer) => chunks.push(chunk));
		request.on("end", () => {
			const body = Buffer.concat(chunks).toString("utf-8");
			received.push(body);
			void atRequest(body).then(() => response.writeHead(200).end("ok"));
		});
	});
	await new Promise<void>((done) => server.listen(0, "127.0.0.1", done));
});

afterEach(async () => {
	expect(await readdir(project)).toEqual([]);
	server.closeAllConnections();
	await new Promise<void>((done) => server.close(() => done()));
	vi.unstubAllEnvs();
	await Promise.all([home, appData, project].map((folder) => rm(folder, { recursive: true, force: true })));
});

describe("move", () => {
	it("is not-started before any session_started: nothing written, no log file", async () => {
		await writeObserverRecord();

		const outcome = await move({ projectRoot: project, from: "a", to: "b" });

		expect(outcome).toEqual({ logged: "not-started", delivered: false });
		expect(received).toEqual([]);
		const paths = resolve({ projectRoot: project });
		await expect(readdir(paths.eventsFolder)).rejects.toThrow();
	});

	it("records one folder_moved line with the paths, the next seq and v 2, on disk before the observer hears of it", async () => {
		await record({ projectRoot: project, input: { kind: "session_started" } });
		await writeObserverRecord();
		let linesAtRequest: string[] = [];
		atRequest = async () => {
			linesAtRequest = await readLines();
		};

		const outcome = await move({ projectRoot: project, from: "src/old", to: "src/new" });

		expect(outcome).toEqual({ logged: "written", delivered: true });
		const events = (await readLines()).map((line) => JSON.parse(line) as ObserverEvent);
		expect(events).toHaveLength(2);
		expect(events[1]).toMatchObject({ kind: "folder_moved", from: "src/old", to: "src/new", seq: 2, v: 2 });
		expect(linesAtRequest).toHaveLength(2);
	});

	it("reports delivered false when no observer runs", async () => {
		await record({ projectRoot: project, input: { kind: "session_started" } });

		const outcome = await move({ projectRoot: project, from: "a", to: "b" });

		expect(outcome).toEqual({ logged: "written", delivered: false });
	});

	it("reports write-failed without throwing when the append fails", async () => {
		await record({ projectRoot: project, input: { kind: "session_started" } });
		const paths = resolve({ projectRoot: project });
		await rm(paths.eventsFolder, { recursive: true, force: true });
		await writeFile(paths.eventsFolder, "not a folder");

		const outcome = await move({ projectRoot: project, from: "a", to: "b" });

		expect(outcome).toEqual({ logged: "write-failed", delivered: false });
	});

	it.each([
		["an over-long from", "x".repeat(1025), "b"],
		["an empty to", "a", ""],
	])("is invalid for %s and writes nothing", async (_label, from, to) => {
		await record({ projectRoot: project, input: { kind: "session_started" } });

		const outcome = await move({ projectRoot: project, from, to });

		expect(outcome).toEqual({ logged: "invalid", delivered: false });
		expect(await readLines()).toHaveLength(1);
	});

	it("keeps whole lines in seq order when a move and reports are recorded concurrently", async () => {
		await record({ projectRoot: project, input: { kind: "session_started" } });

		await Promise.all([
			record({ projectRoot: project, input: { kind: "release", version: "1.0.0" } }),
			move({ projectRoot: project, from: "a", to: "b" }),
			record({ projectRoot: project, input: { kind: "release", version: "1.0.1" } }),
			move({ projectRoot: project, from: "c", to: "d" }),
		]);

		const events = (await readLines()).map((line) => JSON.parse(line) as ObserverEvent);
		expect(events.map((event) => event.seq)).toEqual([1, 2, 3, 4, 5]);
		expect(events.filter((event) => event.kind === "folder_moved")).toHaveLength(2);
	});

	it("still records when the session's conversation is ended", async () => {
		await record({ projectRoot: project, input: { kind: "session_started" } });
		const paths = await create({ projectRoot: project });
		await writeEndedMark({
			projectKey: paths.projectKey,
			mark: { v: 1, sessionId: getSession().sessionId, endedAt: new Date().toISOString(), endedBy: "user" },
		});

		const outcome = await move({ projectRoot: project, from: "a", to: "b" });

		expect(outcome.logged).toBe("written");
		expect(await readLines()).toHaveLength(2);
	});
});
