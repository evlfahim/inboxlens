export type ItemSource = "email" | "note" | "clipping";

export interface Item {
  id: string;
  source: ItemSource;
  title: string;
  body: string;
  tags: string[];
  starred: boolean;
  archived: boolean;
  created_at: string; // ISO 8601
  raw_ref: string | null;
  external_id: string | null;
  dedupe_hash: string | null;
}

export type NewItem = Omit<Item, "id" | "created_at" | "dedupe_hash"> & {
  id?: string;
  created_at?: string;
  dedupe_hash?: string | null;
};

export const ITEM_SOURCES: readonly ItemSource[] = ["email", "note", "clipping"];
