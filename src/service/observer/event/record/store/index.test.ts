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
import resolveRoot from "@/util/runtimePaths/resolveRoot/index.js";
import resolveEventLog from "@/util/runtimePaths/resolveEventLog/index.js";
import { schema } from "@/service/observer/event/shared/schema/index.js";

type Store = typeof import("./index.js").default;
type GetSession = typeof import("../session/index.js").default;

let store: Store;
let getSession: GetSession;
let home: string;
let appData: string;
let project: string;
let server: Server;
let received: string[];

async function writeObserverRecord(): Promise<void> {
	const paths = resolveRoot();
	await mkdir(paths.root, { recursive: true });
	const address = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
	await writeFile(paths.observerFile, JSON.stringify({ address, token: "t", pid: process.pid, version: "1.0.0" }));
}

async function readLines(): Promise<string[]> {
	const file = resolveEventLog({ projectRoot: project, sessionId: getSession().sessionId });
	return (await readFile(file, "utf-8")).split("\n").filter((line) => line !== "");
}

beforeEach(async () => {
	vi.resetModules();
	store = (await import("./index.js")).default;
	getSession = (await import("../session/index.js")).default;

	home = await mkdtemp(path.join(tmpdir(), "aide-store-home-"));
	appData = await mkdtemp(path.join(tmpdir(), "aide-store-appdata-"));
	project = await mkdtemp(path.join(tmpdir(), "aide-store-project-"));
	vi.mocked((await import("node:os")).homedir).mockReturnValue(home);
	vi.stubEnv("AIDEMD_HOME", path.join(appData, "aidemd"));

	received = [];
	server = createServer((request, response) => {
		const chunks: Buffer[] = [];
		request.on("data", (chunk: Buffer) => chunks.push(chunk));
		request.on("end", () => {
			received.push(Buffer.concat(chunks).toString("utf-8"));
			response.writeHead(200).end("ok");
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

describe("store", () => {
	it.each([
		["a report", { kind: "release", version: "1.0.0" } as const],
		["a move", { kind: "folder_moved", from: "a", to: "b" } as const],
	])("stamps %s with the session id, rising seq, pid, v 2 and an ISO ts", async (_label, event) => {
		const first = await store({ projectRoot: project, event });
		const second = await store({ projectRoot: project, event });

		expect(first).toEqual({ written: true, delivered: false });
		expect(second.written).toBe(true);
		const events = (await readLines()).map((line) => schema.parse(JSON.parse(line)));
		expect(events.map((stored) => stored.seq)).toEqual([1, 2]);
		for (const stored of events) {
			expect(stored.sessionId).toBe(getSession().sessionId);
			expect(stored.pid).toBe(process.pid);
			expect(stored.v).toBe(2);
			expect(new Date(stored.ts).toISOString()).toBe(stored.ts);
			expect(stored).toMatchObject(event);
		}
	});

	it("posts the stamped line to a running observer", async () => {
		await writeObserverRecord();

		const outcome = await store({ projectRoot: project, event: { kind: "release", version: "1.0.0" } });

		expect(outcome).toEqual({ written: true, delivered: true });
		expect(received).toEqual(await readLines());
	});

	it("still posts, and reports the detail, after a failed append", async () => {
		await writeObserverRecord();
		const paths = resolve({ projectRoot: project });
		await mkdir(paths.folder, { recursive: true });
		await writeFile(paths.eventsFolder, "not a folder");

		const outcome = await store({ projectRoot: project, event: { kind: "release", version: "1.0.0" } });

		expect(outcome.written).toBe(false);
		expect(outcome.delivered).toBe(true);
		expect(outcome.detail).toBeTruthy();
		expect(received).toHaveLength(1);
	});
});
