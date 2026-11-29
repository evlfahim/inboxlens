export const CORE_VERSION = "0.1.0";

export interface ScaffoldCheck {
  package: string;
  ok: boolean;
}

export function scaffoldCheck(): ScaffoldCheck {
  return { package: "@inboxlens/core", ok: true };
}
