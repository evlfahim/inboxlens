export const CORE_VERSION = "0.1.0";

export interface ScaffoldCheck {
  package: string;
  ok: boolean;
}

export function scaffoldCheck(): ScaffoldCheck {
  return { package: "@inboxlens/core", ok: true };
}

export * from "./schema.js";
export * from "./migrations.js";
export * from "./db.js";
export * from "./ingest/index.js";
export * from "./search.js";
export * from "./archive.js";
export * from "./export.js";
export * from "./star.js";
export * from "./sync.js";
