import type { Item, ItemSource } from "@inboxlens/core";

export interface ListParams {
  query?: string;
  source?: string;
  tag?: string;
  archived?: string; // "0" | "1" | ""
  starred?: string;
  from?: string;
  to?: string;
  limit?: number;
  offset?: number;
}

export interface ListResponse {
  items: Item[];
  total: number;
}

async function req<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, init);
  if (!res.ok) throw new Error(`${res.status} ${await res.text()}`);
  return res.json() as Promise<T>;
}

export function listItems(p: ListParams): Promise<ListResponse> {
  const qs = new URLSearchParams();
  for (const [k, v] of Object.entries(p)) if (v !== undefined && v !== "") qs.set(k, String(v));
  return req<ListResponse>(`/api/items?${qs}`);
}

export function archiveItem(id: string): Promise<Item> {
  return req<Item>(`/api/items/${encodeURIComponent(id)}/archive`, { method: "POST" });
}
export function restoreItem(id: string): Promise<Item> {
  return req<Item>(`/api/items/${encodeURIComponent(id)}/restore`, { method: "POST" });
}
export function toggleStar(id: string): Promise<Item> {
  return req<Item>(`/api/items/${encodeURIComponent(id)}/star`, { method: "POST" });
}
export function archiveAllRead(): Promise<{ archived: string[] }> {
  return req<{ archived: string[] }>(`/api/archive-all-read`, { method: "POST" });
}
export function undoArchive(): Promise<{ undone: boolean; item_id?: string; archived?: boolean }> {
  return req(`/api/undo`, { method: "POST" });
}

export function exportItems(p: ListParams & { format: "markdown" | "json" | "csv" }): Promise<{ content: string; filename: string }> {
  const qs = new URLSearchParams();
  for (const [k, v] of Object.entries(p)) if (v !== undefined && v !== "") qs.set(k, String(v));
  return req(`/api/export?${qs}`);
}

export function seedDemo(): Promise<{ inserted: number; skipped: number }> {
  return req(`/api/seed`, { method: "POST" });
}

export type { Item, ItemSource };
