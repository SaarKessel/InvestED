import { describe, expect, it } from "vitest";
import { searchCommands } from "./commandSearch";
const entries = [{ id: "research", label: "Asset research" }, { id: "calculator", label: "Smart calculator" }, { id: "loans", label: "Loans" }, { id: "gapsheet", label: "GapSheet" }];
const find = (query: string) => searchCommands(entries, query, (x) => x.label).map((x) => x.id);
describe("bilingual tool search", () => {
  it("uses Hebrew aliases in an English interface", () => expect(find("רִבִּית דְּרִיבִית")).toEqual(["calculator"]));
  it("accepts multiple words and ranks exact paths first", () => { expect(find("portfolio builder")).toEqual(["calculator"]); expect(find("  GAPSheet  ")).toEqual(["gapsheet"]); });
  it("shows no irrelevant fallback if the query has no match", () => expect(find("kestrel fruit")).toEqual([]));
});
