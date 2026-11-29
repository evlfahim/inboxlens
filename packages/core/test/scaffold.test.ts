import { describe, it, expect } from "vitest";
import { scaffoldCheck, CORE_VERSION } from "../src/index.js";

describe("core scaffold", () => {
  it("reports ok", () => {
    expect(scaffoldCheck().ok).toBe(true);
    expect(CORE_VERSION).toBe("0.1.0");
  });
});
