#!/usr/bin/env node
import { realpathSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";
import {
  openDatabase,
  searchItems,
  exportItems,
  archiveItem,
  restoreItem,
  toggleStar,
  type Db,
} from "@inboxlens/core";

export interface McpServerOptions {
  dbPath?: string;
}

function textResult(text: string) {
  return { content: [{ type: "text" as const, text }] };
}

function jsonResult(value: unknown) {
  return textResult(JSON.stringify(value, null, 2));
}

export function createMcpServer(options: McpServerOptions = {}): { server: McpServer; db: Db } {
  const db = openDatabase(options.dbPath ?? process.env.INBOXLENS_DB ?? ":memory:");
  const server = new McpServer({ name: "inboxlens", version: "0.1.0" });

  const filtersShape = {
    query: z.string().optional().describe("Full-text search query"),
    source: z.enum(["email", "note", "clipping"]).optional().describe("Filter by source"),
    tag: z.string().optional().describe("Filter by tag"),
    archived: z.boolean().optional().describe("Filter by archived state"),
    starred: z.boolean().optional().describe("Filter by starred state"),
    from: z.string().optional().describe("Created-at >= (ISO date)"),
    to: z.string().optional().describe("Created-at <= (ISO date)"),
    limit: z.number().int().positive().max(1000).optional().describe("Max items (default 50)"),
    offset: z.number().int().nonnegative().optional().describe("Offset"),
  };

  server.registerTool(
    "list",
    {
      title: "List items",
      description: "List inbox items with optional filters (source, tag, archived, starred, date range).",
      inputSchema: filtersShape,
    },
    async (args) => {
      const items = searchItems(db, { ...args, limit: args.limit ?? 50 });
      return jsonResult({ count: items.length, items });
    }
  );

  server.registerTool(
    "search",
    {
      title: "Search items",
      description: "Full-text search across email, notes, and clippings.",
      inputSchema: filtersShape,
    },
    async (args) => {
      if (!args.query || !args.query.trim()) {
        return { content: [{ type: "text" as const, text: "Error: query is required" }], isError: true };
      }
      const items = searchItems(db, { ...args, limit: args.limit ?? 50 });
      return jsonResult({ count: items.length, items });
    }
  );

  server.registerTool(
    "archive",
    {
      title: "Archive / restore item",
      description: "Archive an item (or restore it with action=restore).",
      inputSchema: {
        id: z.string().describe("Item id (or unique prefix)"),
        action: z.enum(["archive", "restore"]).default("archive"),
      },
    },
    async (args) => {
      try {
        const item = args.action === "restore" ? restoreItem(db, resolveId(db, args.id)) : archiveItem(db, resolveId(db, args.id));
        return jsonResult(item);
      } catch (err) {
        return { content: [{ type: "text" as const, text: `Error: ${(err as Error).message}` }], isError: true };
      }
    }
  );

  server.registerTool(
    "export",
    {
      title: "Export items",
      description: "Export items as markdown, JSON, or CSV with optional filters.",
      inputSchema: {
        ...filtersShape,
        format: z.enum(["markdown", "json", "csv"]).default("markdown"),
      },
    },
    async (args) => {
      const { format, ...filters } = args;
      const text = exportItems(db, { ...filters, format, limit: filters.limit ?? 1000 });
      return textResult(text);
    }
  );

  server.registerTool(
    "star",
    {
      title: "Toggle star",
      description: "Toggle the starred state of an item.",
      inputSchema: { id: z.string().describe("Item id (or unique prefix)") },
    },
    async (args) => {
      try {
        return jsonResult(toggleStar(db, resolveId(db, args.id)));
      } catch (err) {
        return { content: [{ type: "text" as const, text: `Error: ${(err as Error).message}` }], isError: true };
      }
    }
  );

  return { server, db };
}

function resolveId(db: Db, prefix: string): string {
  const exact = db.prepare("SELECT id FROM items WHERE id = ?").get(prefix) as { id: string } | undefined;
  if (exact) return exact.id;
  const matches = db.prepare("SELECT id FROM items WHERE id LIKE ?").all(`${prefix}%`) as { id: string }[];
  if (matches.length === 1) return matches[0].id;
  if (matches.length > 1) throw new Error(`Ambiguous id prefix: ${prefix} (${matches.length} matches)`);
  throw new Error(`Item not found: ${prefix}`);
}

const isMain = process.argv[1] && import.meta.url === pathToFileURL(realpathSync(process.argv[1])).href;
if (isMain) {
  const { server } = createMcpServer();
  const transport = new StdioServerTransport();
  await server.connect(transport);
  console.error("inboxlens-mcp: running on stdio");
}
