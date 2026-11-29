import type { NewItem } from "../schema.js";

export interface ClippingInput {
  url: string;
  title: string;
  excerpt?: string;
  created_at?: string;
}

export function parseClipping(input: ClippingInput): NewItem {
  if (!input.url || !input.title) throw new Error("clipping requires url and title");
  return {
    source: "clipping",
    title: input.title,
    body: input.excerpt ?? "",
    tags: [],
    starred: false,
    archived: false,
    created_at: input.created_at ?? new Date().toISOString(),
    raw_ref: input.url,
    external_id: input.url,
  };
}

export function parseClippings(raw: string): NewItem[] {
  const data = JSON.parse(raw);
  const arr = Array.isArray(data) ? data : [data];
  return arr.map((d) => parseClipping(d as ClippingInput));
}
