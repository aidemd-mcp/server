import { describe, expect, it } from "vitest";
import judgeVolume from "./index.js";

const ROOT = "D:\\proj";

describe("judgeVolume on win32 with a drive root", () => {
	it.each(["src/x", ".", "\\x", "d:/proj/x", "D:x", "\\\\host", "\\??\\C:\\x"])("%s stays on the root's volume", (path) => {
		expect(judgeVolume({ root: ROOT, path, platform: "win32" })).toBe("same");
	});

	it.each(["Q:/x", "Q:x", "C:\\Windows\\x", "\\\\?\\Q:\\x", "//?/Q:/x", "\\\\?\\D:\\proj\\x", "\\\\.\\C:\\x", "//./D:/proj/x"])(
		"%s is another drive or a device spelling of a drive",
		(path) => {
			expect(judgeVolume({ root: ROOT, path, platform: "win32" })).toBe("drive");
		},
	);

	it.each([
		"\\\\host\\share\\x",
		"//host/share/x",
		"\\\\?\\UNC\\h\\s\\x",
		"\\\\?\\Volume{0}\\x",
		"\\\\?\\GLOBALROOT\\Device\\x",
		"\\\\.\\NUL",
	])("%s is remote", (path) => {
		expect(judgeVolume({ root: ROOT, path, platform: "win32" })).toBe("remote");
	});
});

describe("judgeVolume on win32 with a share root", () => {
	const shareRoot = "\\\\host\\share\\proj";

	it.each(["src/x", "//HOST/share/proj/x"])("%s stays on the share", (path) => {
		expect(judgeVolume({ root: shareRoot, path, platform: "win32" })).toBe("same");
	});

	it("calls another share remote", () => {
		expect(judgeVolume({ root: shareRoot, path: "\\\\host\\other\\x", platform: "win32" })).toBe("remote");
	});
});

describe("judgeVolume on another platform", () => {
	it.each(["src/x", "Q:/x", "\\\\?\\Q:\\x", "\\\\host\\share\\x", "\\\\.\\NUL", "/etc/x"])("%s is same", (path) => {
		expect(judgeVolume({ root: "/home/proj", path, platform: "linux" })).toBe("same");
	});
});
