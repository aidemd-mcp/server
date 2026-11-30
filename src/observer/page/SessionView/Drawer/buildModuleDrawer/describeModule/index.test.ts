import { describe, expect, it } from "vitest";
import buildModules from "@/observer/page/SessionView/buildModules/index.js";
import makeContext from "@/observer/page/__fixtures__/makeContext/index.js";
import makeStatus from "@/observer/page/__fixtures__/makeStatus/index.js";
import makeSpec from "@/observer/page/__fixtures__/makeSpec/index.js";
import makeWork from "@/observer/page/__fixtures__/makeWork/index.js";
import SCORE_NODE from "@/observer/page/__fixtures__/SCORE_NODE/index.js";
import describeModule from "./index.js";

const FOLDER = "src/tools/score";

function rowIn(tree = [SCORE_NODE]) {
	return buildModules({ tree })[0]!;
}

describe("describeModule", () => {
	it("states alignment, plan status with its count, and working now", () => {
		const context = makeContext({ status: makeStatus({ tree: [SCORE_NODE], running: [makeWork()] }) });
		expect(describeModule({ folder: FOLDER, row: rowIn(), context })).toBe("approved · aligned · plan approved 3/9 · working now");
	});

	it("leaves out working now when the followed session does not run the module", () => {
		const context = makeContext({ status: makeStatus({ tree: [SCORE_NODE], running: [makeWork({ sessionId: "s2" })] }) });
		expect(describeModule({ folder: FOLDER, row: rowIn(), context })).toBe("approved · aligned · plan approved 3/9");
	});

	it("reads a running module recorded as an absolute path", () => {
		const context = makeContext({ status: makeStatus({ tree: [SCORE_NODE], running: [makeWork({ module: "/work/app/src/tools/score" })] }) });
		expect(describeModule({ folder: FOLDER, row: rowIn(), context })).toContain("working now");
	});

	it("leads with proposed for a proposed spec", () => {
		const proposed = { ...SCORE_NODE, files: [makeSpec({ folder: FOLDER, file: "src/tools/score/.aide", approval: "proposed" })] };
		const context = makeContext({ status: makeStatus({ tree: [proposed] }) });
		expect(describeModule({ folder: FOLDER, row: rowIn([proposed]), context })).toBe("proposed · aligned");
	});

	it("states an unreadable approval", () => {
		const unreadable = { ...SCORE_NODE, files: [makeSpec({ folder: FOLDER, file: "src/tools/score/.aide", approval: "unreadable" })] };
		const context = makeContext({ status: makeStatus({ tree: [unreadable] }) });
		expect(describeModule({ folder: FOLDER, row: rowIn([unreadable]), context })).toBe("approval unreadable · aligned");
	});

	it("is null when the observer reported nothing about the module", () => {
		expect(describeModule({ folder: FOLDER, row: null, context: makeContext({ status: null }) })).toBeNull();
	});
});
