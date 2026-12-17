import { describe, expect, it } from "vitest";
import { ARCHIVE_PROVENANCE, ARCHIVE_SYMBOLS, getArchiveHistory } from "./botWikiHistory";
import { runImportedBotHistory } from "./botAllocation";

describe("Official public-domain historical replay", () => {
  it.each(ARCHIVE_SYMBOLS)("loads and replays sixty recorded closes for %s", symbol => {
    const series = getArchiveHistory(symbol, "2026-12-17")!;
    expect(series.candles).toHaveLength(60);
    expect(series.candles[0]).toMatchObject({date:"2017-12-29",close:{MSFT:85.54,C:74.41}[symbol]});
    expect(series.candles.at(-1)).toMatchObject({date:"2018-03-27",close:{MSFT:89.47,C:68.28}[symbol]});
    expect(ARCHIVE_PROVENANCE[symbol].source).toMatch(/^https:\/\/www\.quandl\.com\/api\/v3\/datasets\/WIKI\//);
    expect(runImportedBotHistory(series,"mix","even","medium").replay).toHaveLength(60);
  });
  it("does not expose replay inputs dated on or after the evaluation day", () => expect(getArchiveHistory("MSFT","2018-03-27")).toBeNull());
});
