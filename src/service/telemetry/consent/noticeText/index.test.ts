import { describe, expect, it } from "vitest";
import noticeText from "./index.js";

describe("noticeText", () => {
  it.each([
    "`aidemd-mcp telemetry off`",
    "AIDEMD_TELEMETRY_DISABLED=1",
    "DO_NOT_TRACK=1",
    "`aidemd-mcp telemetry status`",
    "Nothing has been sent yet.",
  ])("contains %s", (fragment) => {
    expect(noticeText).toContain(fragment);
  });

  it("is a single line with no trailing whitespace", () => {
    expect(noticeText).not.toMatch(/\n/);
    expect(noticeText).toBe(noticeText.trim());
  });
});
