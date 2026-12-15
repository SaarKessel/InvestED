// Existing in-process API result lifetimes, in milliseconds, keyed by purpose.
// HTTP cache headers, source freshness and provider backoff are separate policies.
export const API_RESULT_TTL_MS = {
  sec13f: 6 * 60 * 60 * 1000,
} as const;
