/** The approved structured-result types the chat can render as cards (see resultCards.tsx). */
export const RESULT_KEYS = ["desk", "calc", "symbol", "scenario", "marketsim", "wb", "filings", "earnings", "comparesec", "etf", "macro", "fx", "math", "ledger", "oos", "copyfund", "dividends", "historicalclose", "quote", "companynews", "prov"] as const;
export type ResultKey = (typeof RESULT_KEYS)[number];
