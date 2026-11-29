import type { NewItem } from "../schema.js";

function parseHeaders(raw: string): { headers: Record<string, string>; body: string } {
  const idx = raw.indexOf("\n\n");
  const head = idx === -1 ? raw : raw.slice(0, idx);
  const body = idx === -1 ? "" : raw.slice(idx + 2);
  const headers: Record<string, string> = {};
  let current = "";
  for (const line of head.split(/\r?\n/)) {
    if (/^\s/.test(line) && current) headers[current] += " " + line.trim();
    else {
      const m = line.match(/^([A-Za-z0-9-]+):\s*(.*)$/);
      if (m) { current = m[1].toLowerCase(); headers[current] = m[2]; }
    }
  }
  return { headers, body };
}

/** Parse a single raw RFC822 message (as delivered by an IMAP client) into an email item. */
export function parseImapMessage(raw: string): NewItem {
  const { headers, body } = parseHeaders(raw);
  const date = headers["date"] ? new Date(headers["date"]) : new Date();
  const created = isNaN(date.getTime()) ? new Date().toISOString() : date.toISOString();
  return {
    source: "email",
    title: headers["subject"] ?? "(no subject)",
    body: body.trim(),
    tags: [],
    starred: false,
    archived: false,
    created_at: created,
    raw_ref: null,
    external_id: headers["message-id"] ?? null,
  };
}

/** Ingest raw IMAP messages (already fetched by the caller). */
export function ingestImapMessages(rawMessages: string[]): NewItem[] {
  return rawMessages.map(parseImapMessage);
}
