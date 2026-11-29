import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { openDatabase, ingestItems } from "@inboxlens/core";
import { createMcpServer } from "../src/server.js";

let dir: string;
let dbPath: string;

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), "inboxlens-mcp-"));
  dbPath = join(dir, "test.db");
  const db = openDatabase(dbPath);
  ingestItems(db, [
    { source: "note", title: "Buy milk", body: "2% organic", tags: ["errands"], created_at: "2026-01-01T00:00:00.000Z" },
    { source: "email", title: "Weekly report", body: "Q4 numbers", tags: ["work"], created_at: "2026-01-02T00:00:00.000Z" },
    { source: "clipping", title: "MCP article", body: "Model context protocol", tags: ["tech"], created_at: "2026-01-03T00:00:00.000Z" },
  ]);
  db.close();
});

afterEach(() => {
  rmSync(dir, { recursive: true, force: true });
});

async function makeClient() {
  const { server, db } = createMcpServer({ dbPath });
  const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();
  const client = new Client({ name: "test-client", version: "0.0.1" });
  await Promise.all([server.connect(serverTransport), client.connect(clientTransport)]);
  return { client, db, close: async () => { await client.close(); await server.close(); db.close(); } };
}

function textOf(result: any): string {
  return result.content.map((c: any) => c.text ?? "").join("\n");
}

describe("mcp server", () => {
  it("lists tools", async () => {
    const { client, close } = await makeClient();
    const tools = await client.listTools();
    expect(tools.tools.map((t) => t.name).sort()).toEqual(["archive", "export", "list", "search", "star"]);
    await close();
  });

  it("list returns seeded items", async () => {
    const { client, close } = await makeClient();
    const res = await client.callTool({ name: "list", arguments: {} });
    const data = JSON.parse(textOf(res));
    expect(data.count).toBe(3);
    await close();
  });

  it("search finds by query", async () => {
    const { client, close } = await makeClient();
    const res = await client.callTool({ name: "search", arguments: { query: "milk" } });
    const data = JSON.parse(textOf(res));
    expect(data.count).toBe(1);
    expect(data.items[0].title).toBe("Buy milk");
    await close();
  });

  it("search requires query", async () => {
    const { client, close } = await makeClient();
    const res = await client.callTool({ name: "search", arguments: {} });
    expect(res.isError).toBe(true);
    await close();
  });

  it("archive then restore via id prefix", async () => {
    const { client, close } = await makeClient();
    const list = JSON.parse(textOf(await client.callTool({ name: "list", arguments: { source: "note" } })));
    const id = list.items[0].id;
    const res = await client.callTool({ name: "archive", arguments: { id: id.slice(0, 8) } });
    expect(JSON.parse(textOf(res)).archived).toBe(true);
    const res2 = await client.callTool({ name: "archive", arguments: { id: id.slice(0, 8), action: "restore" } });
    expect(JSON.parse(textOf(res2)).archived).toBe(false);
    await close();
  });

  it("export returns markdown", async () => {
    const { client, close } = await makeClient();
    const res = await client.callTool({ name: "export", arguments: { format: "markdown" } });
    expect(textOf(res)).toContain("# InboxLens Export");
    await close();
  });

  it("export returns csv", async () => {
    const { client, close } = await makeClient();
    const res = await client.callTool({ name: "export", arguments: { format: "csv", source: "note" } });
    expect(textOf(res)).toContain("Buy milk");
    await close();
  });

  it("star toggles", async () => {
    const { client, close } = await makeClient();
    const list = JSON.parse(textOf(await client.callTool({ name: "list", arguments: { source: "email" } })));
    const id = list.items[0].id;
    const res = await client.callTool({ name: "star", arguments: { id } });
    expect(JSON.parse(textOf(res)).starred).toBe(true);
    await close();
  });
});
