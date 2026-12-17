/** The experimental Strategy Lab card is dev-only; the standalone paper-only replay is independently releasable. */
export const LOCAL_BOT_STUDIO = import.meta.env.DEV && import.meta.env.VITE_LOCAL_BOT_STUDIO === "1";
export const PAPER_REPLAY_ENABLED = true;
export const BOT_WORKSPACE_PATH = "/algotrade";

export function isBotWorkspacePath(pathname: string): boolean {
  return pathname.replace(/\/+$/u, "") === BOT_WORKSPACE_PATH;
}

/** State carries only the prior in-app route, never chat draft text or account data. */
export function botWorkspaceReturn(state: unknown): string {
  if (typeof state !== "object" || state === null || !("botReturnTo" in state)) return "/";
  const path = state.botReturnTo;
  if (typeof path !== "string" || !path.startsWith("/") || path.startsWith("//") || path.includes("\\") || [...path].some(char => char.charCodeAt(0) < 32)) return "/";
  try {
    const origin = "https://invested.invalid";
    const target = new URL(path, origin);
    return target.origin !== origin || isBotWorkspacePath(target.pathname) ? "/" : `${target.pathname}${target.search}${target.hash}`;
  } catch {
    return "/";
  }
}
