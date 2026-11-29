import { describe, it, expect, beforeEach, vi } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const html = readFileSync(resolve(__dirname, "../index.html"), "utf8");

const sampleItems = [
  { id: "a1", source: "note", title: "First", body: "body1", tags: ["x"], starred: false, archived: false, read: false, created_at: "2026-01-01T00:00:00Z", raw_ref: null },
  { id: "a2", source: "email", title: "Second", body: "body2", tags: [], starred: true, archived: false, read: true, created_at: "2026-01-02T00:00:00Z", raw_ref: null },
];

function mockFetch() {
  const calls: { url: string; method: string }[] = [];
  const fetchMock = vi.fn(async (url: any, init?: any) => {
    const u = String(url);
    const method = init?.method || "GET";
    calls.push({ url: u, method });
    const json = (o: any) => ({ ok: true, json: async () => o, text: async () => JSON.stringify(o) });
    if (u.startsWith("/api/items?")) return json({ items: sampleItems, total: 2 });
    if (u.endsWith("/archive")) return json({ ...sampleItems[0], archived: true });
    if (u.endsWith("/restore")) return json({ ...sampleItems[0], archived: false });
    if (u.endsWith("/star")) return json({ ...sampleItems[0], starred: true });
    if (u.endsWith("/undo")) return json({ undone: true });
    if (u.endsWith("/archive-all-read")) return json({ archived: ["a2"] });
    if (u.endsWith("/seed")) return json({ inserted: 0, skipped: 0 });
    if (u.startsWith("/api/export")) return json({ content: "x", filename: "x.md" });
    return json({});
  });
  vi.stubGlobal("fetch", fetchMock);
  return calls;
}

async function loadApp() {
  document.body.innerHTML = html.match(/<body>([\s\S]*?)<\/body>/)![1].replace(/<script[\s\S]*?<\/script>/, "");
  await import("./main");
  await new Promise(r => setTimeout(r, 20));
}

describe("web UI keyboard flow", () => {
  beforeEach(() => { vi.resetModules(); mockFetch(); });

  it("renders items and moves selection with arrows", async () => {
    await loadApp();
    expect(document.querySelectorAll(".item").length).toBe(2);
    expect((document.querySelector(".item.selected") as HTMLElement)?.dataset.id).toBe("a1");
    document.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowDown", bubbles: true }));
    await new Promise(r => setTimeout(r, 10));
    expect((document.querySelector(".item.selected") as HTMLElement)?.dataset.id).toBe("a2");
  });

  it("archives selected item with 'a'", async () => {
    const calls = mockFetch();
    await loadApp();
    document.dispatchEvent(new KeyboardEvent("keydown", { key: "a", bubbles: true }));
    await new Promise(r => setTimeout(r, 30));
    expect(calls.some(c => c.url.includes("/api/items/a1/archive") && c.method === "POST")).toBe(true);
  });

  it("stars selected item with 's'", async () => {
    const calls = mockFetch();
    await loadApp();
    document.dispatchEvent(new KeyboardEvent("keydown", { key: "s", bubbles: true }));
    await new Promise(r => setTimeout(r, 30));
    expect(calls.some(c => c.url.includes("/api/items/a1/star") && c.method === "POST")).toBe(true);
  });

  it("focuses search with '/'", async () => {
    await loadApp();
    document.dispatchEvent(new KeyboardEvent("keydown", { key: "/", bubbles: true }));
    expect(document.activeElement?.id).toBe("search");
  });
});
