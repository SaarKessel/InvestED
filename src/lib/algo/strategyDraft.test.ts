import { describe, expect, it } from "vitest";
import { buildPaperDraft as parse, nextField, verifiedDraft } from "./strategyDraft";

describe("paper strategy prompt review", () => {
  it.each(["Stock: Microsoft; Strategy: RSI; size: 25%", "מניה: מיקרוסופט; אסטרטגיה: RSI; גודל עסקה: 25%"])("maps equivalent HE/EN criteria from %s", text => {
    expect(verifiedDraft(parse(text))).toEqual({symbol:"MSFT", strategy:"rsi", risk:"medium", split:"even"});
  });
  it("can collect multiple turns without filling missing fields", () => {
    const stock = parse("Citigroup"); expect(nextField(stock)).toBe("strategy");
    const mix = parse("both",stock); expect(nextField(mix)).toBe("split");
    const allocation = parse("חצי חצי",mix); expect(nextField(allocation)).toBe("risk");
    expect(verifiedDraft(parse("twenty five percent",allocation))).toEqual({symbol:"C",strategy:"mix",split:"even",risk:"medium"});
  });
  it.each(["not RSI", "TSLA", "stop at 3%", "daily loss limit: 2%", "leverage 2x", "buy using real money", "toString", "constructor", "upsize 10%", "split: 70/30", "stock: C", "size: 50%"])("blocks unsupported or conflicting instruction %s", text => {
    expect(verifiedDraft(parse(`MSFT; RSI; 25%; ${text}`))).toBeNull();
  });
});

it.each([
  "Stock: Citigroup; Strategy: custom RSI; period: 8; entry below: 40; exit above: 62.25; size: 25%",
  "מניה: סיטיגרופ; אסטרטגיה: RSI מותאם; תקופה: 8; כניסה מתחת: 40; יציאה מעל: 62.25; גודל עסקה: 25%",
])("builds exact custom RSI rules without silently accepting general strategy text: %s", text => {
  expect(verifiedDraft(parse(text))).toEqual({symbol:"C",strategy:"custom_rsi",split:"even",risk:"medium",custom:{period:8,entry:40,exit:62.25}});
});
it.each(["period: 0", "period: 31", "period: 2.5", "entry below: 99", "entry below: 0", "exit above: 100", "exit above: 35", "exit above: 0", "stop at 2%", "split: 50/50"])("doesn't apply bad or conflicting custom rule %s", text => {
  expect(verifiedDraft(parse(`MSFT; custom RSI; 25%; period: 8; entry below: 40; exit above: 62; ${text}`))).toBeNull();
});
it("blocks custom rules attached to a preset or with an inverted threshold", () => {
  expect(verifiedDraft(parse("MSFT; MACD; 25%; period: 8"))).toBeNull();
  expect(verifiedDraft(parse("C; custom RSI; 25%; period: 8; entry below: 85; exit above: 60"))).toBeNull();
  expect(nextField(parse("MSFT; custom RSI; 25%; period: 8"))).toBe("entry");
});

it.each([
  'Buy Citigroup when RSI(8) is below 40, sell when RSI is above 62, and use 25% per trade.',
  'קנו את סיטיגרופ כשה־RSI(8) נמוך מ־40, ומכרו כשהוא גבוה מ־62, בגודל עסקה של 25%.',
])('accepts the whole supported natural-language sentence without omitting a clause: %s', sentence=>{
  expect(verifiedDraft(parse(sentence))?.custom).toEqual({period:8,entry:40,exit:62});
  expect(verifiedDraft(parse(sentence + ' Stop at 3%.'))).toBeNull();
  expect(verifiedDraft(parse(sentence.replace(/Buy|קנו/,'Never trade')))).toBeNull();
});
it('does not turn crossing into merely being above or below a threshold',()=>{
  expect(verifiedDraft(parse('Buy Citigroup when RSI(8) crosses below 40, sell when RSI is above 62, and use 25% per trade.'))).toBeNull();
});

const decimalDraft = (entry: string, exit = "62.50", size = "25%") => `MSFT; custom RSI; period 8; entry below ${entry}; exit above ${exit}; size ${size}`;
it.each(["40,25", "40, 25", "40 ,, 25", "40,\n25", "40，25", "40،25", "40٫25", "40٬25", "40,\u200f25"])('keeps the whole draft unapplied for ambiguous numeric punctuation %s', number => {
  const d = parse(decimalDraft(number));
  expect(d).toMatchObject({values:{},ambiguousNumber:true});
  expect(d.unresolved).toEqual([decimalDraft(number)]);
  expect(verifiedDraft(d)).toBeNull();
  expect(verifiedDraft(parse("entry below 40.25",d))).toBeNull();
});
it('does not turn Hebrew decimal-comma digits into the trade size across clause boundaries', () => {
  const text = "מניה: סיטיגרופ; אסטרטגיה: RSI מותאם; תקופה: 8; כניסה מתחת: 40; יציאה מעל: 62,50; גודל עסקה: 50%";
  expect(verifiedDraft(parse(text))).toBeNull();
  expect(verifiedDraft(parse(text.replace("62,50", "62.50")))?.custom?.exit).toBe(62.5);
});
it('preserves explicit decimals, with checked English and Hebrew whole sentences', () => {
  expect(verifiedDraft(parse(decimalDraft("40.25")))?.custom).toEqual({period:8,entry:40.25,exit:62.5});
  for(const text of ["Buy MSFT when RSI(8) is below 40.25, sell when RSI is above 62.50, use 25% per trade.","קנו את סיטיגרופ כשה־RSI(8) נמוך מ־40.25, ומכרו כשהוא גבוה מ־62.50, בגודל עסקה של 25%."]) {
    expect(verifiedDraft(parse(text))?.custom).toEqual({period:8,entry:40.25,exit:62.5});
  }
});
it('does not remove existing unambiguous comma or newline clause separators', () => {
  expect(verifiedDraft(parse("MSFT, RSI, size 25%"))?.symbol).toBe("MSFT");
  expect(verifiedDraft(parse("MSFT\nRSI\n25%"))?.risk).toBe("medium");
});

const macdDraft = (extra = "") => `Stock: MSFT; strategy: custom MACD; fast: 3; slow: 5; signal: 2; size: 25%${extra}`;
it.each([
  [macdDraft(),"MSFT"],
  ["מניה: סיטיגרופ; אסטרטגיה: MACD מותאם; מהיר: 3; איטי: 5; אות: 2; גודל עסקה: 25%","C"],
])('keeps exact typed MACD passes and explicit values %s', (text,symbol) => {
  expect(verifiedDraft(parse(text))).toEqual({symbol,strategy:"custom_macd",risk:"medium",split:"even",macd:{fast:3,slow:5,signal:2}});
});
it.each([
  macdDraft().replace("fast: 3", "fast: 5"), macdDraft().replace("fast: 3", "fast: 0"), macdDraft().replace("signal: 2", "signal: 1"),
  macdDraft().replace("slow: 5", "slow: 58"),macdDraft().replace("signal: 2", "signal: 2.5"),macdDraft().replace("signal: 2", "signal: 2,25"),
  macdDraft().replace("signal: 2; ", ""),macdDraft("; stop loss 2%"),macdDraft("; fast: 4"),macdDraft("; period: 9"),
  macdDraft("; allocation: 50/50"),macdDraft().replace("custom MACD", "MACD"),macdDraft().replace("MSFT", "AAPL"),
])('withholds custom MACD with incompatible or incomplete conditions %s', text=>expect(verifiedDraft(parse(text))).toBeNull());
it('has no default periods for custom MACD and respects the archive boundary',()=>{
  const missing=parse("MSFT; custom MACD; 25%; fast: 5");expect(nextField(missing)).toBe("slow");expect(verifiedDraft(missing)).toBeNull();
  expect(verifiedDraft(parse(macdDraft().replace("slow: 5", "slow: 57")))?.macd?.slow).toBe(57);
});
