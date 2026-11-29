import { describe, it, expect } from "vitest";
import { scaffoldCheck } from "@inboxlens/core";

describe("mcp scaffold", () => {
  it("imports core", () => {
    expect(scaffoldCheck().ok).toBe(true);
  });
});
