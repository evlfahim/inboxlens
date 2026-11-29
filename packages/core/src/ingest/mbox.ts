import type { NewItem } from "../schema.js";

function parseHeaders(raw: string): { headers: Record<string, string>; body: string } {
  const idx = raw.indexOf("\n\n");
  const head = idx === -1 ? raw : raw.slice(0, idx);
  const body = idx === -1 ? "" : raw.slice(idx + 2);
  const headers: Record<string, string> = {};
  let current = "";
  for (const line of head.split(/\r?\n/)) {
    if (/^\s/.test(line) && current) {
      headers[current] += " " + line.trim();
    } else {
      const m = line.match(/^([A-Za-z0-9-]+):\s*(.*)$/);
      if (m) { current = m[1].toLowerCase(); headers[current] = m[2]; }
    }
  }
  return { headers, body };
}

export function parseMbox(raw: string): NewItem[] {
  const parts = raw.split(/\r?\n(?=From )/).filter((p) => p.trim().length > 0);
  const items: NewItem[] = [];
  for (const part of parts) {
    const text = part.replace(/^From .*\r?\n/, "");
    const { headers, body } = parseHeaders(text);
    const subject = headers["subject"] ?? "(no subject)";
    const date = headers["date"] ? new Date(headers["date"]) : new Date();
    const created = isNaN(date.getTime()) ? new Date().toISOString() : date.toISOString();
    const externalId = headers["message-id"] ?? null;
    items.push({
      source: "email",
      title: subject,
      body: body.trim(),
      tags: [],
      starred: false,
      archived: false,
      created_at: created,
      raw_ref: null,
      external_id: externalId,
    });
  }
  return items;
}
