import { describe, expect, it } from "vitest";
import fingerprintRetiredFile from "./index.js";

describe("fingerprintRetiredFile", () => {
	it("fingerprints LF and CRLF versions of the same text equal", () => {
		expect(fingerprintRetiredFile("a\r\nb\r\n")).toBe(fingerprintRetiredFile("a\nb\n"));
	});

	it("fingerprints a trailing-space change differently", () => {
		expect(fingerprintRetiredFile("a \nb\n")).not.toBe(fingerprintRetiredFile("a\nb\n"));
	});

	it("fingerprints an added blank line differently", () => {
		expect(fingerprintRetiredFile("a\n\nb\n")).not.toBe(fingerprintRetiredFile("a\nb\n"));
	});

	it("returns 64 lowercase hex characters", () => {
		expect(fingerprintRetiredFile("anything")).toMatch(/^[0-9a-f]{64}$/);
	});
});
