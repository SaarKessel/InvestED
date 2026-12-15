// Share-link encoding for a saved comparison snapshot (base64url JSON).
import type { CompareResult } from "./compareDesk.js";

export function encodeSnapshot(data: CompareResult): string {
  return btoa(unescape(encodeURIComponent(JSON.stringify(data)))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

export function decodeSnapshot(encoded: string): CompareResult | null {
  try {
    const b64 = encoded.replace(/-/g, "+").replace(/_/g, "/");
    const parsed = JSON.parse(decodeURIComponent(escape(atob(b64)))) as CompareResult;
    return parsed && parsed.kind === "sec-comparison" && parsed.cells ? parsed : null;
  } catch {
    return null;
  }
}
