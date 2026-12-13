// ---------------------------------------------------------------------------
// InvestED — Smart Financial Scenario Engine v12
// Educational Financial Simulation Engine
// ---------------------------------------------------------------------------

import type {
  FinancialScenario
} from "@/types";

import { analyzeFinancialGoal } from "./goalEngine";
import {
  getHorizonProfile,
  HORIZON_LABELS,
} from "./investmentMappings";

export type {
  FinancialScenario
} from "@/types";

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

export const DEFAULT_WITHDRAWAL_RATE_PCT = 4;
export const DEFAULT_INFLATION_PCT = 2.5;

// ---------------------------------------------------------------------------
// Asset Classes
// ---------------------------------------------------------------------------

export interface AssetClassOption {
  key: string;
  label: string;
  englishLabel: string;
  i18nKey: string;
  expectedReturnPct: number;
  annualReturnPct: number;
  keywords: string[];
  description: string;
}

export const ASSET_CLASSES: AssetClassOption[] = [
  {
    key: "sp500",
    label: "מדד S&P 500",
    englishLabel: "S&P 500 Index",
    i18nKey: "asset_sp500",
    expectedReturnPct: 7,
    annualReturnPct: 7,
    keywords: [
      "s&p",
      "sp500",
      "s&p500",
      "s and p",
      "סנופי",
      "אס אנד פי"
    ],
    description: "מדד רחב הכולל חברות גדולות בארה״ב."
  },
  {
    key: "world",
    label: "מדד עולמי",
    englishLabel: "Global Index",
    i18nKey: "asset_world",
    expectedReturnPct: 8,
    annualReturnPct: 8,
    keywords: [
      "world",
      "msci",
      "עולמי",
      "גלובלי"
    ],
    description: "פיזור בין שווקים בינלאומיים."
  },
  {
    key: "nasdaq",
    label: "Nasdaq",
    englishLabel: "Nasdaq",
    i18nKey: "asset_nasdaq",
    expectedReturnPct: 11,
    annualReturnPct: 11,
    keywords: [
      "nasdaq",
      "נאסדק",
      "נאסד״ק",
      "נאסדק 100",
      "נאסד״ק 100"
    ],
    description: "חשיפה גבוהה לחברות טכנולוגיה."
  },
  {
    key: "bonds",
    label: "אג״ח",
    englishLabel: "Bonds",
    i18nKey: "asset_bonds",
    expectedReturnPct: 3,
    annualReturnPct: 3,
    keywords: [
      "אגח",
      "אג״ח",
      "bonds",
      "bond",
      "סולידי",
      "יציבות",
      "בטוח"
    ],
    description: "אפיק בעל תנודתיות נמוכה יחסית."
  },
  {
    key: "balanced",
    label: "תיק מאוזן",
    englishLabel: "Balanced Portfolio",
    i18nKey: "asset_balanced",
    expectedReturnPct: 7,
    annualReturnPct: 7,
    keywords: [
      "מאוזן",
      "פיזור",
      "תיק",
      "השקעה כללית"
    ],
    description: "שילוב בין מספר סוגי נכסים."
  }
];

// ---------------------------------------------------------------------------
// Parsed Query
// ---------------------------------------------------------------------------

export type TargetAmountSource =
  | "explicit"
  | "retirement_income"
  | "none";

export interface ParsedQuery {
  age: number | null;
  years: number;
  monthlyContribution: number;
  principal: number;
  targetAmount: number | null;
  targetMonthlyIncome: number | null;
  assetClassKey: string;
  targetAmountSource: TargetAmountSource;
}

// ---------------------------------------------------------------------------
// Text Helpers
// ---------------------------------------------------------------------------

function normalizeText(text: string): string {
  return text
    .toLowerCase()
    .replace(/₪/g, "")
    // "15y", "15 yrs", "15-year" read as years; "700/month" and "700/mo" read as "700 per month".
    .replace(/(\d)\s*-?\s*(?:yrs?|y)\b/g, "$1 years")
    .replace(/(\d)\s*-\s*year\b/g, "$1 year")
    .replace(/(\d)\s*\/\s*(?:month|mo)\b/g, "$1 per month")
    .replace(/\s+/g, " ")
    .trim();
}

// ---------------------------------------------------------------------------
// Currency Detection
// ---------------------------------------------------------------------------

function detectCurrency(text: string): string {
  const normalized = text.toLowerCase();

  if (
    /\busd\b/.test(normalized) ||
    normalized.includes("$") ||
    /\bdollars?\b/.test(normalized) ||
    normalized.includes("דולר") ||
    /\bdollars?\b/.test(normalized)
  ) {
    return "USD";
  }

  if (
    /\beur\b/.test(normalized) ||
    normalized.includes("€") ||
    /\beuros?\b/.test(normalized) ||
    normalized.includes("יורו") ||
    /\beuros?\b/.test(normalized)
  ) {
    return "EUR";
  }

  if (
    /\bgbp\b/.test(normalized) ||
    normalized.includes("£") ||
    /\bpounds?\b/.test(normalized) ||
    normalized.includes("לIRA") ||
    normalized.includes("פאונד") ||
    /\bpounds?\b/.test(normalized)
  ) {
    return "GBP";
  }

  if (
    /\bjpy\b/.test(normalized) ||
    normalized.includes("¥") ||
    /\byen\b/.test(normalized)
  ) {
    return "JPY";
  }

  if (
    /\bcad\b/.test(normalized) ||
    normalized.includes("c$") ||
    normalized.includes("canadian") ||
    normalized.includes("קנדי")
  ) {
    return "CAD";
  }

  if (
    /\baud\b/.test(normalized) ||
    normalized.includes("a$") ||
    normalized.includes("australian") ||
    normalized.includes("אוסטרלי")
  ) {
    return "AUD";
  }

  if (
    /\bchf\b/.test(normalized) ||
    normalized.includes("swiss") ||
    normalized.includes("שוויצרי")
  ) {
    return "CHF";
  }

  if (
    normalized.includes("₪") ||
    normalized.includes("ils") ||
    normalized.includes("shekel") ||
    normalized.includes("שקל") ||
    normalized.includes("ש״ח") ||
    normalized.includes("ש\"ח")
  ) {
    return "ILS";
  }

  return "ILS";
}

// ---------------------------------------------------------------------------
// Asset Detection
// ---------------------------------------------------------------------------

function detectAssetClass(text: string): string {
  const normalized = normalizeText(text);

  if (
    normalized.includes("s&p") ||
    normalized.includes("sp500") ||
    normalized.includes("s&p500") ||
    /\bs\s+and\s+p\b/.test(normalized) ||
    normalized.includes("אס אנד פי") ||
    normalized.includes("סנופי")
  ) {
    return "sp500";
  }

  if (
    normalized.includes("nasdaq") ||
    normalized.includes("נאסדק") ||
    normalized.includes("נאסד״ק")
  ) {
    return "nasdaq";
  }

  if (
    normalized.includes("אגח") ||
    normalized.includes("אג״ח") ||
    /\bbonds?\b/.test(normalized)
  ) {
    return "bonds";
  }

  if (
    normalized.includes("world") ||
    normalized.includes("msci world") ||
    normalized.includes("עולמי") ||
    normalized.includes("גלובלי")
  ) {
    return "world";
  }

  return "balanced";
}

// ---------------------------------------------------------------------------
// Amount Parsing
// ---------------------------------------------------------------------------

function parseAmount(
  value: number,
  unit: string
): number {
  const normalized = unit
    .toLowerCase()
    .trim();

  if (
    normalized === "k" ||
    normalized === "אלף" ||
    normalized === "thousand"
  ) {
    return value * 1_000;
  }

  if (
    normalized === "m" ||
    normalized === "million" ||
    normalized === "מיליון" ||
    normalized === "מליון"
  ) {
    return value * 1_000_000;
  }

  return value;
}

function detectAmount(text: string): number {
  const normalized = normalizeText(text)
    .replace(/,/g, "");

  if (
    normalized.includes("חצי מיליון") ||
    normalized.includes("חצי מליון")
  ) {
    return 500_000;
  }

  if (
    normalized.includes("מיליון וחצי") ||
    normalized.includes("מליון וחצי")
  ) {
    return 1_500_000;
  }

  if (
    normalized.includes("שני מיליון") ||
    normalized.includes("שני מליון")
  ) {
    return 2_000_000;
  }

  if (
    normalized.includes("רבע מיליון") ||
    normalized.includes("רבע מליון")
  ) {
    return 250_000;
  }

  const englishMillion = normalized.match(
    /(\d+(?:\.\d+)?)\s*million\b/i
  );

  if (englishMillion) {
    return Math.round(
      Number(englishMillion[1]) * 1_000_000
    );
  }

  const patterns = [
    /(\d+(?:\.\d+)?)\s*(מיליון|מליון|million)/i,
    /(\d+(?:\.\d+)?)\s*(m)\b/i,
    /(\d+(?:\.\d+)?)\s*(k)\b/i,
    /(\d+(?:\.\d+)?)\s*(אלף)/i,
    /(\d+(?:\.\d+)?)\s*(thousand)/i,
    /(\d{1,3}(?:,\d{3})+)/,
    /(\d{5,})/
  ];

  for (const pattern of patterns) {
    const match = normalized.match(pattern);

    if (match) {
      return Math.round(
        parseAmount(
          Number(match[1].replace(/,/g, "")),
          match[2] ?? ""
        )
      );
    }
  }

  return 0;
}

// ---------------------------------------------------------------------------
// Initial Investment Detection
// ---------------------------------------------------------------------------

const INITIAL_AMOUNT_PATTERNS: RegExp[] = [
    /(?:יש לי|יש ברשותי|ברשותי|קיים לי|מחזיק|השקעתי|מתחיל עם|מתחילה עם|התחלתי עם|התחלתי ב-?)\s*(?:היום|כיום|כרגע)?\s*(?:הון של|הון בסך|סכום של|סכום)?\s*\$?\s*(\d[\d,.]*(?:\.\d+)?)\s*(k|m|אלף|מיליון|מליון|thousand|million)?/i,

    /(?:initial investment|starting capital|initial capital)\s*(?:of|is|:)?\s*(?:\$|usd\s*)?\s*(\d[\d,.]*(?:\.\d+)?)\s*(k|m|thousand|million)?/i,

    // Explicit lump sum with a horizon. The horizon/upfront lookahead keeps
    // monthly "invest X per month" phrases in the monthly parser.
    /(?:if\s+i\s+|i\s+)?invest\s+\$?\s*(\d[\d,.]*(?:\.\d+)?)\s*(k|m|thousand|million)?\s*(?:shekels?|ils?|nis|₪|usd|eur|gbp|euros?|pounds?|dollars?|\$)?\s*(?:at\s+\d+(?:\.\d+)?%\s*)?(?=for\s+\d+\s*years?|over\s+\d+\s*years?|initially\b|upfront\b)/i,

    /(?:want to|planning to|going to|would like to)\s+invest\s+(?:\$|usd\s*)?\s*(\d[\d,.]*(?:\.\d+)?)\s*(k|m|thousand|million)?\s*(?:shekels?|ils?|₪)?\s*(?:initially|upfront|as a start)?\b/i,

    /(?<!(?:want|need|like|hope|hoping|aim|aiming|trying)\s+to\s+)(?:have|got)\s+(?:\$|usd\s*)?\s*(\d[\d,.]*(?:\.\d+)?)\s*(k|m|thousand|million)?\s*(?:shekels?|ils?|₪)?\s*(?:to invest|to start|available)?\b/i,

    /(\d[\d,.]*(?:\.\d+)?)\s*(k|m|thousand|million)?\s*(?:shekels?|ils?|₪)?\s*(?:to invest|to start|initially|upfront|initial)\b/i,

    /(?:starting|beginning|starting off|start|starts|begin|begins)\s+with\s+(?:\$|usd\s*)?\s*(\d[\d,.]*(?:\.\d+)?)\s*(k|m|thousand|million)?\s*(?:shekels?|ils?|₪)?/i,

    /half\s+(?:a\s+)?million/i,

    /quarter\s+(?:of\s+)?a\s+million/i,
    // Hebrew lump sum anchored to an explicit currency with an investment
    // horizon ahead: "10,000 דולר ב-7% ל-20 שנה", "10000 דולר בעוד 20 שנה".
    // The negative lookahead keeps monthly/yearly contribution phrases in
    // the monthly parser.
    /(\d[\d,.]*(?:\.\d+)?)\s*(k|m|אלף|מיליון|מליון|thousand|million)?\s*(?=(דולר(?:ים)?|יורו|אירו|שקל(?:ים)?|ש["״']?ח|₪|usd|dollars?|ils))\3(?!\s*(?:בחודש|לחודש|כל חודש|בשנה|לשנה|per month|a month|every month|each month|monthly))(?=[\s\S]{0,80}(?:שנה|שנים|years?))/i,

  ];

function detectInitialAmount(text: string): number {
  const normalized = normalizeText(text);

  const initialPatterns = INITIAL_AMOUNT_PATTERNS;


  for (const pattern of initialPatterns) {
    const match = normalized.match(pattern);

    if (!match) {
      continue;
    }

    let value: number;
    let unit: string = "";

    if (pattern.source.includes("half") || pattern.source.includes("quarter")) {
      value = pattern.source.includes("quarter") ? 250000 : 500000;
    } else {
      value = Number(
        match[1].replace(/,/g, "").trim()
      );

      if (
        !Number.isFinite(value) ||
        value <= 0
      ) {
        continue;
      }

      unit = (match[2] ?? "").toLowerCase().trim();
    }

    // If the match is clearly in a monthly-only context, skip it
    // unless there's also explicit initial investment language elsewhere
    const matchText = match[0].toLowerCase();
    const isMonthlyMatch =
      matchText.includes("per month") ||
      matchText.includes("monthly") ||
      matchText.includes("every month") ||
      matchText.includes("each month") ||
      matchText.includes("a month") ||
      matchText.includes("בחודש") ||
      matchText.includes("לחודש");

    const hasOtherInitialContext =
      normalized.includes("initial investment") ||
      normalized.includes("starting capital") ||
      normalized.includes("initial capital") ||
      normalized.includes("want to invest") ||
      normalized.includes("planning to invest") ||
      normalized.includes("have") ||
      normalized.includes("got") ||
      normalized.includes("starting with") ||
      normalized.includes("beginning with") ||
      /half\s+(?:a\s+)?million/i.test(normalized) ||
      /quarter\s+(?:of\s+)?a\s+million/i.test(normalized);

    if (isMonthlyMatch && !hasOtherInitialContext) {
      continue;
    }

    return Math.round(
      parseAmount(
        value,
        unit
      )
    );
  }

  // "יש לי מיליון שקל": a bare Hebrew million after a holding verb is exactly 1,000,000.
  if (/(?:יש לי|ברשותי|מחזיק|מחזיקה|השקעתי|מתחיל עם|מתחילה עם)\s+(?:מיליון|מליון)(?![א-ת])(?!\s+וחצי)/.test(normalized)) {
    return 1_000_000;
  }

  const hebrewAmountPhrases =
    normalized.includes("חצי מיליון") ||
    normalized.includes("חצי מליון") ||
    normalized.includes("מיליון וחצי") ||
    normalized.includes("מליון וחצי") ||
    normalized.includes("שני מיליון") ||
    normalized.includes("שני מליון") ||
    normalized.includes("רבע מיליון") ||
    normalized.includes("רבע מליון");

  if (hebrewAmountPhrases) {
    return detectAmount(text);
  }

  return 0;
}
 function detectInitialAmountSpecified(
  text: string
): boolean {
  const normalized = normalizeText(text);

  const initialPatterns = INITIAL_AMOUNT_PATTERNS;

  for (const pattern of initialPatterns) {
    const match = normalized.match(pattern);

    if (!match) {
      continue;
    }

    if (pattern.source.includes("half") || pattern.source.includes("quarter")) {
      return true;
    }

    const value = Number(
      match[1].replace(/,/g, "")
    );

    if (
      Number.isFinite(value) &&
      value > 0
    ) {
      return true;
    }
  }

  if (/(?:יש לי|ברשותי|מחזיק|מחזיקה|השקעתי|מתחיל עם|מתחילה עם)\s+(?:מיליון|מליון)(?![א-ת])(?!\s+וחצי)/.test(normalized)) {
    return true;
  }

  if (
    normalized.includes("חצי מיליון") ||
    normalized.includes("חצי מליון") ||
    normalized.includes("מיליון וחצי") ||
    normalized.includes("מליון וחצי") ||
    normalized.includes("שני מיליון") ||
    normalized.includes("שני מליון") ||
    normalized.includes("רבע מיליון") ||
    normalized.includes("רבע מליון") ||
    normalized.includes("half a million") ||
    normalized.includes("quarter of a million")
  ) {
    return true;
  }

  return false;
}

// ---------------------------------------------------------------------------
// Monthly Contribution Detection
// ---------------------------------------------------------------------------

function detectMonthlyContribution(
  text: string,
  retirementIncomeGoal: number | null = null
): number {
  const normalized = normalizeText(text);

  const patterns = [
    // Hebrew: מפקיד X, מוסיף X, מפריש X, חוסך X (with optional monthly context)
    /(?:מפקיד|מוסיף|מפריש|חוסך)\s+(?:של\s+)?(\d[\d,]*(?:\.\d+)?)\s*(k|m|אלף|מיליון|מליון|thousand|million)?/i,

    // English: explicit monthly patterns first (highest priority)
    /(\d[\d,]*(?:\.\d+)?)\s*(?:shekels?|ils?|nis|₪|usd|eur|gbp|euros?|pounds?|dollars?|\$)?\s*(?:per month|every month|each month|a month|monthly)/i,

    /(?<![\d,])(\d+(?:\.\d+)?)\s*(k|m|thousand|million)?\s*(?:shekels?|ils?|nis|₪|usd|eur|gbp|euros?|pounds?|dollars?|\$)?\s*(?:per month|every month|each month|a month|monthly)/i,

    // English: "contribute X monthly", "deposit X per month", "add X every month"
    /(?:contribute|deposit|add|contributing|depositing|adding)\s+(\d[\d,]*(?:\.\d+)?)\s*(?:shekels?|ils?|nis|₪|usd|eur|gbp|euros?|pounds?|dollars?|\$)?\s*(?:per month|every month|each month|monthly|a month)?/i,

    /(?<![\d,])(\d+(?:\.\d+)?)\s*(k|m|thousand|million)?\s*(?:shekels?|ils?|nis|₪|usd|eur|gbp|euros?|pounds?|dollars?|\$)?\s*(?:per month|every month|each month|monthly|a month)/i,

    // Hebrew: X currency בחודש, X לחודש, X כל חודש
    /(\d[\d,]*(?:\.\d+)?)\s*(?:שקל(?:ים)?|ש["״']?ח|₪|דולר(?:ים)?|יורו|אירו|usd|eur|ils)?\s*(?:בחודש|לחודש|כל חודש)/i,

    /(?<![\d,])(\d+(?:\.\d+)?)\s*(k|m|אלף|מיליון|מליון)\s*(?:שקל(?:ים)?|ש["״']?ח|₪|דולר(?:ים)?|יורו|אירו|usd|eur|ils)?\s*(?:בחודש|לחודש|כל חודש)/i,
  ];

  for (const pattern of patterns) {
    const match = normalized.match(pattern);

    if (!match) {
      continue;
    }

    const matchedText = match[0];

    const retirementIncomeContext =
      /הכנסה|בפרישה|לאחר הפרישה|retirement|retire/i
        .test(matchedText);

    if (retirementIncomeContext) {
      continue;
    }

    const value = Number(
      match[1].replace(/,/g, "")
    );

    if (
      !Number.isFinite(value) ||
      value <= 0
    ) {
      continue;
    }

    // "add 3000 yearly" / "add 300 weekly" is a per-period amount: convert it
    // to the monthly figure the projection uses instead of reading it as monthly.
    const tail = normalized.slice((match.index ?? 0) + match[0].length);
    const periodFactor =
      /^\s*(?:shekels?|ils?|nis|₪|usd|eur|gbp|euros?|pounds?|dollars?|\$)?\s*(?:yearly|annually|per year|a year|every year|each year)\b/.test(tail) ||
      /^\s*(?:שקלים|שקל|דולר|₪)?\s*(?:בשנה|לשנה|כל שנה)(?![א-ת])/.test(tail)
        ? 1 / 12
        : /^\s*(?:shekels?|ils?|nis|₪|usd|eur|gbp|euros?|pounds?|dollars?|\$)?\s*(?:weekly|per week|a week|every week|each week)\b/.test(tail) ||
          /^\s*(?:שקלים|שקל|דולר|₪)?\s*(?:בשבוע|לשבוע|כל שבוע)(?![א-ת])/.test(tail)
          ? 52 / 12
          : 1;

    const amount = Math.round(
      parseAmount(
        value,
        match[2] ?? ""
      ) * periodFactor
    );

    // The retirement-income goal ("הכנסה של 10000 בחודש") is a monthly amount
    // too, but it is what the user wants to receive, not what they deposit.
    if (retirementIncomeGoal !== null && amount === retirementIncomeGoal) {
      continue;
    }

    return amount;
  }

  return 0;
}

// ---------------------------------------------------------------------------
// Age Detection
// ---------------------------------------------------------------------------

function detectAge(
  text: string
): number | null {
  const normalized = normalizeText(text);

  const hebrewMatch = normalized.match(
    /(?:אני\s*)?(?:בן|בת)\s*(\d+)/i
  );

  if (hebrewMatch) {
    return Number(hebrewMatch[1]);
  }

  const englishMatch = normalized.match(
    /(?:i am|i'm|age[:\s]+)?(\d{1,3})\s*years?\s*old/i
  );

  if (englishMatch) {
    return Number(englishMatch[1]);
  }

  // "I am 30", "I'm 40", "age: 35", "aged 28": a plausible age that is not a percentage or an amount.
  const englishBareMatch = normalized.match(
    /(?:\bi am\s+|\bi'm\s+|\bage[:\s]+|\baged\s+)(\d{1,3})\b(?!\s*(?:%|percent|k\b|m\b|thousand|million|\$|dollars?|shekels?|usd))/i
  );

  if (englishBareMatch) {
    const bare = Number(englishBareMatch[1]);
    if (bare >= 10 && bare <= 100) {
      return bare;
    }
  }

  return null;
}

// ---------------------------------------------------------------------------
// Target Age Detection
// ---------------------------------------------------------------------------

function detectTargetAge(
  text: string
): number | null {
  const normalized = normalizeText(text);

  const patterns = [
    /עד\s*גיל\s*(\d+)/i,
    /בגיל\s*(\d+)/i,
    /פורש\s*בגיל\s*(\d+)/i,
    /לפרוש\s*בגיל\s*(\d+)/i,
    /פרישה\s*בגיל\s*(\d+)/i,
    /retire\s*(?:at|by)\s*(\d+)/i,
    /retirement\s*(?:at|by)\s*(\d+)/i,
    /retirement\s+age\s*(?:is|of|:)?\s*(\d+)/i
  ];

  for (const pattern of patterns) {
    const match = normalized.match(pattern);

    if (match) {
      return Number(match[1]);
    }
  }

  return null;
}

// ---------------------------------------------------------------------------
// Years Detection
// ---------------------------------------------------------------------------

function detectYears(
  text: string,
  age: number | null,
  targetAge: number | null
): number {
  const normalized = normalizeText(text);

  const futureMatch = normalized.match(
    /בעוד\s*(\d+(?:\.\d+)?)\s*(?:שנה|שנים)/i
  );

  if (futureMatch) {
    return Number(futureMatch[1]);
  }

  const explicitMatch = normalized.match(
    /(?:למשך|תקופה של|ל-?)\s*(\d+(?:\.\d+)?)\s*(?:שנה|שנים)/i
  );

  if (explicitMatch) {
    return Number(explicitMatch[1]);
  }

  const englishExplicitMatch = normalized.match(
    /(?:for|over|during|within|period of)\s*(?:a\s+)?(?:period\s+of\s*)?(\d+(?:\.\d+)?)\s*years?\b(?!\s*old)/i
  );

  if (englishExplicitMatch) {
    return Number(englishExplicitMatch[1]);
  }

  // A horizon in months ("for 18 months") is a fraction of a year, not the 10-year default.
  const monthsMatch = normalized.match(
    /(?:for|over|during|within|period of|ל-?|למשך)\s*(?:a\s+)?(\d+)\s*(?:months|חודשים)/i
  );

  if (monthsMatch) {
    return Number(monthsMatch[1]) / 12;
  }

  const englishSimpleMatch = normalized.match(
    /(\d+(?:\.\d+)?)\s*years?\b(?!\s*old)/i
  );

  if (englishSimpleMatch) {
    return Number(englishSimpleMatch[1]);
  }

  const simpleMatch = normalized.match(
    /(\d+(?:\.\d+)?)\s*(?:שנה|שנים)/i
  );

  if (simpleMatch) {
    return Number(simpleMatch[1]);
  }

  if (
    age !== null &&
    targetAge !== null
  ) {
    return Math.max(
      targetAge - age,
      1
    );
  }

  return 10;
}

// ---------------------------------------------------------------------------
// Target Monthly Income Detection
// ---------------------------------------------------------------------------

function detectTargetMonthlyIncome(
  text: string
): number | null {
  const normalized = normalizeText(text);

  const retirementContext =
    normalized.includes("פרישה") ||
    normalized.includes("לפרוש") ||
    normalized.includes("פורש") ||
    normalized.includes("חופש כלכלי") ||
    normalized.includes("עצמאות כלכלית") ||
    normalized.includes("retire") ||
    normalized.includes("retirement");

  if (!retirementContext) {
    return null;
  }

   const patterns = [
    /(?:הכנסה|הכנסה חודשית|להכנסה|פנסיה|פנסיה חודשית|קצבה)\s*(?:של\s*)?(\d[\d,]*(?:\.\d+)?)\s*(k|m|אלף|מיליון|מליון)?\s*(?:שקל)?\s*(?:בחודש|לחודש)/i,

    /(?:רוצה|לקבל|לחיות\s*(?:מ-?|על)?)\s*(?:לקבל\s*)?(?:הכנסה\s*)?(?:של\s*)?(\d[\d,]*(?:\.\d+)?)\s*(k|m|אלף|מיליון|מליון)?\s*(?:שקל)?\s*(?:בחודש|לחודש)/i,

    /(\d[\d,]*(?:\.\d+)?)\s*(k|m|אלף|מיליון|מליון)?\s*(?:שקל)?\s*(?:בחודש|לחודש)\s*(?:בפרישה|לאחר הפרישה)/i,

    /(?:בפרישה|לאחר הפרישה)\s*(?:עם\s*)?(?:הכנסה\s*)?(?:של\s*)?(\d[\d,]*(?:\.\d+)?)\s*(k|m|אלף|מיליון|מליון)?\s*(?:שקל)?\s*(?:בחודש|לחודש)/i,

    /(?:הכנסה חודשית|פנסיה חודשית)\s*(?:של\s*)?(\d[\d,]*(?:\.\d+)?)\s*(k|m|אלף|מיליון|מליון)?(?![\d\s]*(?:בחודש|לחודש))/i,

    /(?:חופש כלכלי|עצמאות כלכלית)\s+(?:עם\s*)?(\d[\d,]*(?:\.\d+)?)\s*(k|m|אלף|מיליון|מליון)?\s*(?:שקל)?\s*(?:בחודש|לחודש)/i,

    // English: "income of 4000 a month", "live on 3000 a month", "receive 5k monthly".
    /(?:income of|income|pension of|pension|receive|live on|live off|withdraw|get)\s+\$?(\d[\d,]*(?:\.\d+)?)\s*(k|m|thousand|million)?\s*(?:shekels?|ils?|dollars?|usd)?\s*(?:(?:a|per|each|every)\s+month|monthly)/i,

    // English: "5000 a month income", "6k a month in retirement".
    /\$?(\d[\d,]*(?:\.\d+)?)\s*(k|m|thousand|million)?\s*(?:shekels?|ils?|dollars?|usd)?\s*(?:(?:a|per|each|every)\s+month|monthly)\s+(?:of\s+)?(?:(?:passive\s+)?income|pension|to\s+live\s+on|(?:in|during|after)\s+retirement|when i retire)/i
  ];


  for (const pattern of patterns) {
    const match = normalized.match(pattern);

    if (!match) {
      continue;
    }

    const value = Number(
      match[1].replace(/,/g, "")
    );

    if (
      !Number.isFinite(value) ||
      value <= 0
    ) {
      continue;
    }

    return Math.round(
      parseAmount(
        value,
        match[2] ?? ""
      )
    );
  }

  return null;
}

// ---------------------------------------------------------------------------
// Explicit Target Amount Detection
// ---------------------------------------------------------------------------

function detectExplicitTargetAmount(
  text: string
): number | null {

  const normalized = normalizeText(text);

  const phraseTargets: Array<{
    phrase: string;
    amount: number;
  }> = [
    {
      phrase: "חצי מיליון",
      amount: 500_000
    },
    {
      phrase: "חצי מליון",
      amount: 500_000
    },
    {
      phrase: "מיליון וחצי",
      amount: 1_500_000
    },
    {
      phrase: "מליון וחצי",
      amount: 1_500_000
    },
    {
      phrase: "שני מיליון",
      amount: 2_000_000
    },
    {
      phrase: "שני מליון",
      amount: 2_000_000
    },
    {
      phrase: "רבע מיליון",
      amount: 250_000
    },
    {
      phrase: "רבע מליון",
      amount: 250_000
    }
  ];

  const hasTargetContext =
    normalized.includes("יעד") ||
    normalized.includes("מטרה") ||
    normalized.includes("להגיע") ||
    normalized.includes("רוצה") ||
    normalized.includes("צריך") ||
    normalized.includes("target") ||
    normalized.includes("goal") ||
    normalized.includes("retire") ||
    normalized.includes("retirement");

  if (hasTargetContext) {

    for (const target of phraseTargets) {

      if (
        normalized.includes(target.phrase)
      ) {
        return target.amount;
      }
    }
  }

  const patterns = [

    // Hebrew explicit target
    /(?:יעד|מטרה)(?:\s+שלי)?\s*(?:(?:של|היא|הוא)\s*)?(\d[\d,]*(?:\.\d+)?)\s*(k|m|אלף|מיליון|מליון)?/i,

    // Hebrew "להגיע ל..."
    /(?:להגיע|להגיע ל|להגיע ל־|להגיע ל-)\s*(\d[\d,]*(?:\.\d+)?)\s*(k|m|אלף|מיליון|מליון)?/i,

    // Hebrew "לצבור / לחסוך X"
    /(?:לצבור|לחסוך)\s*(\d[\d,]*(?:\.\d+)?)(?![\d,.])\s*(k|m|אלף|מיליון|מליון)?(?![א-ת])(?!\s*(?:(?:ש"ח|שקלים|שקל|₪)\s*)?(?:בחודש|לחודש|כל\s*חודש|חודשי|בשנה|לשנה|בכל))/i,

    // English "how do I get to X"
    /how\s+(?:do|can|could|would|should)\s+i\s+(?:get\s+to|reach|hit)\s+\$?\s*(\d[\d,]*(?:\.\d+)?)\s*(k|m|million|thousand)?/i,

    // Hebrew "רוצה / צריך..."
    /(?:רוצה|צריך)\s*(?:להגיע\s*)?(?:ל\s*)?(\d[\d,]*(?:\.\d+)?)\s*(k|m|אלף|מיליון|מליון)?\s*(?:שקל)?/i,

    // English retirement target
    /(?:retire|retirement)\s+(?:with|with\s+a\s+target\s+of)\s+\$?\s*(\d[\d,]*(?:\.\d+)?)\s*(k|m|million|thousand)?/i,

    // English target / goal ("target of 750k", "my target is $1,000,000")
    /(?:target|goal)\s*(?:of|is|:)?\s*\$?\s*(\d[\d,]*(?:\.\d+)?)\s*(k|m|million|thousand)?/i,

    // English "to reach 100000", "can I reach 100,000", "will I get to 200k". A horizon or a rate is not a target.
    /(?:to\s+reach|(?:can|could|will|would|do)\s+i\s+(?:reach|get\s+to|hit))\s+\$?\s*(\d[\d,]*(?:\.\d+)?)\s*(k|m|million|thousand)?(?!\d)(?!\s*(?:%|years?|months?|yrs?))/i,

    // English wish phrasing: "I want to reach 2m", "I want 100000", "aiming for 1.5 million",
    // "trying to save up 50k". A per-month amount or a horizon is not a target.
    /(?:want|would like|aim(?:ing)?|trying|hope|hoping|need)\s+(?:to\s+)?(?:reach|get\s+to|hit|accumulate|build|grow\s+to|have|save(?:\s+up)?)?\s*(?:for\s+)?\$?\s*(\d[\d,]*(?:\.\d+)?)\s*(k|m|million|thousand)?(?!\d)(?!\s*(?:%|years?|months?|yrs?|(?:shekels?|ils?|dollars?|usd)?\s*(?:a|per|each|every)\s+month|(?:shekels?|ils?|dollars?|usd)?\s*monthly))/i
  ];

  for (const pattern of patterns) {

    const match =
      normalized.match(pattern);

    if (!match) {
      continue;
    }

    const value =
      Number(
        match[1].replace(/,/g, "")
      );

    if (
      !Number.isFinite(value) ||
      value <= 0
    ) {
      continue;
    }

    const unit =
      (match[2] ?? "").toLowerCase();

    let amount = value;

    if (
      unit === "k" ||
      unit === "thousand" ||
      unit === "אלף"
    ) {

      amount *= 1_000;

    } else if (
      unit === "m" ||
      unit === "million" ||
      unit === "מיליון" ||
      unit === "מליון"
    ) {

      amount *= 1_000_000;

    }

    return Math.round(amount);
  }

  return null;
}

// ---------------------------------------------------------------------------
// Retirement Target
// ---------------------------------------------------------------------------

export function calculateBaseRetirementTargetAmount(
  targetMonthlyIncome: number,
  withdrawalRatePct: number =
    DEFAULT_WITHDRAWAL_RATE_PCT
): number | null {
  if (
    !Number.isFinite(targetMonthlyIncome) ||
    targetMonthlyIncome <= 0
  ) {
    return null;
  }

  if (
    !Number.isFinite(withdrawalRatePct) ||
    withdrawalRatePct <= 0
  ) {
    return null;
  }

  return Math.round(
    targetMonthlyIncome *
    12 /
    (withdrawalRatePct / 100)
  );
}

export function calculateRetirementTargetAmount(
  targetMonthlyIncome: number,
  years: number,
  withdrawalRatePct: number =
    DEFAULT_WITHDRAWAL_RATE_PCT,
  inflationPct: number =
    DEFAULT_INFLATION_PCT
): number | null {
  const baseTarget =
    calculateBaseRetirementTargetAmount(
      targetMonthlyIncome,
      withdrawalRatePct
    );

  if (baseTarget === null) {
    return null;
  }

  if (
    !Number.isFinite(years) ||
    years < 0
  ) {
    return baseTarget;
  }

  if (
    !Number.isFinite(inflationPct) ||
    inflationPct < 0
  ) {
    return baseTarget;
  }

  return Math.round(
    baseTarget *
    Math.pow(
      1 + inflationPct / 100,
      years
    )
  );
}

// ---------------------------------------------------------------------------
// Target Resolution
// ---------------------------------------------------------------------------

function resolveTargetAmount(
  text: string,
  targetMonthlyIncome: number | null,
  years: number
): {
  targetAmount: number | null;
  source: TargetAmountSource;
} {
  const explicitTarget =
    detectExplicitTargetAmount(text);

  if (
    explicitTarget !== null &&
    explicitTarget > 0
  ) {
    return {
      targetAmount: explicitTarget,
      source: "explicit"
    };
  }

  if (
    targetMonthlyIncome !== null &&
    targetMonthlyIncome > 0
  ) {
    return {
      targetAmount:
        calculateRetirementTargetAmount(
          targetMonthlyIncome,
          years
        ),
      source: "retirement_income"
    };
  }

  return {
    targetAmount: null,
    source: "none"
  };
}

// ---------------------------------------------------------------------------
// Goal Detection
// ---------------------------------------------------------------------------

function detectGoal(
  text: string
): string {
  const normalized = normalizeText(text);

  if (
    normalized.includes("פרישה") ||
    normalized.includes("לפרוש") ||
    normalized.includes("פורש") ||
    normalized.includes("חופש כלכלי") ||
    normalized.includes("עצמאות כלכלית") ||
    normalized.includes("retire") ||
    normalized.includes("retirement") ||
    normalized.includes("עד גיל")
  ) {
    return "retirement";
  }

  if (
    normalized.includes("דירה") ||
    normalized.includes("בית") ||
    normalized.includes("הון עצמי")
  ) {
    return "home";
  }

  if (
    normalized.includes("ילד") ||
    normalized.includes("ילדים") ||
    normalized.includes("לימודים")
  ) {
    return "child";
  }

  return "growth";
}

// ---------------------------------------------------------------------------
// Risk Profile
// ---------------------------------------------------------------------------

export type RiskProfile =
  | "low"
  | "medium"
  | "high";

// ---------------------------------------------------------------------------
// Centralized Horizon Analysis
// ---------------------------------------------------------------------------

export type HorizonProfile =
  | "short"
  | "medium"
  | "long";

export interface HorizonAnalysis {
  years: number;
  profile: HorizonProfile;
  label: string;
}

export function calculateHorizonAnalysis(
  years: number,
  language: "he" | "en" = "he"
): HorizonAnalysis {

  const safeYears =
    Number.isFinite(years)
      ? Math.max(0, years)
      : 0;

  const profile = getHorizonProfile(safeYears);

  return {
    years: safeYears,
    profile,
    label: HORIZON_LABELS[profile][language],
  };
}


function detectRiskProfile(
  assetClassKey: string,
  years: number
): RiskProfile {

  if (assetClassKey === "bonds") {
    return "low";
  }

  if (assetClassKey === "balanced") {
    return "medium";
  }

  if (
    assetClassKey === "sp500" ||
    assetClassKey === "nasdaq" ||
    assetClassKey === "world"
  ) {
    return years >= 15
      ? "high"
      : "medium";
  }

  return "medium";
}

function getRiskLabel(
  riskProfile: RiskProfile,
  language: "he" | "en" = "he"
): string {

  switch (riskProfile) {
    case "low":
      return language === "he" ? "נמוכה" : "Low";

    case "medium":
      return language === "he" ? "בינונית" : "Medium";

    case "high":
      return language === "he" ? "גבוהה" : "High";

    default:
      return language === "he" ? "בינונית" : "Medium";
  }
}

// ---------------------------------------------------------------------------
// Confidence
// ---------------------------------------------------------------------------

export interface ConfidenceResult {
  score: number;
  level: "high" | "medium" | "low";
  reasons: string[];
}

export function calculateConfidence(
  investment: number,
  monthly: number,
  age: number | null,
  years: number,
  asset: string,
  targetAmount: number | null,
  targetMonthlyIncome: number | null
): ConfidenceResult {
  let score = 0;
  const reasons: string[] = [];

  if (investment > 0) {
    score += 20;
    reasons.push("initial_investment_identified");
  } else {
    reasons.push("initial_investment_missing");
  }

  if (monthly > 0) {
    score += 20;
    reasons.push("monthly_contribution_identified");
  } else {
    reasons.push("monthly_contribution_missing");
  }

  if (age !== null) {
    score += 15;
    reasons.push("age_identified");
  } else {
    reasons.push("age_missing");
  }

  if (years > 0) {
    score += 20;
    reasons.push("horizon_identified");
  } else {
    reasons.push("horizon_missing");
  }

  if (asset && asset !== "balanced") {
    score += 15;
    reasons.push("asset_identified");
  } else if (asset === "balanced") {
    score += 10;
    reasons.push("asset_default");
  } else {
    reasons.push("asset_missing");
  }

  if (
    targetAmount !== null ||
    targetMonthlyIncome !== null
  ) {
    score += 10;
    reasons.push("target_identified");
  } else {
    reasons.push("target_missing");
  }

  const clampedScore = Math.min(score, 100);

  let level: ConfidenceResult["level"] = "low";
  if (clampedScore >= 80) level = "high";
  else if (clampedScore >= 50) level = "medium";

  return {
    score: clampedScore,
    level,
    reasons,
  };
}

// ---------------------------------------------------------------------------
// Explicit Return Rate Detection
// ---------------------------------------------------------------------------
//
// If the user explicitly provides an annual return assumption,
// that value takes precedence over the asset-class default.
//
// Examples:
//   "בתשואה של 7%"        -> 7
//   "תשואה של 7%"         -> 7
//   "with 7% return"      -> 7
//   "at 7% annual return" -> 7
//
// If no explicit return is provided, return null so the caller
// can safely fall back to the selected asset's default.
// ---------------------------------------------------------------------------

export function detectExplicitAnnualReturnPct(
  text: string
): number | null {
  const normalized = text
    .replace(/,/g, ".")
    .trim();

  const patterns = [
    /(?:תשואה|ריבית)\s*(?:שנתית\s*)?(?:של\s*)?(\d+(?:\.\d+)?)\s*(?:%|אחוזים?)/i,
    /(?:ב|עם|לפי|על)\s*(?:תשואה|תשואה שנתית)\s*(?:של)?\s*(\d+(?:\.\d+)?)\s*(?:%|אחוזים?)/i,
    /(?:annual\s+return|expected\s+return|return)\s*(?:of|at|is)?\s*(\d+(?:\.\d+)?)\s*%/i,
    /(\d+(?:\.\d+)?)\s*%\s*(?:תשואה|תשואה שנתית|return|annual return)/i,

    // Hebrew: "7 אחוז תשואה" / "7 אחוז ריבית"
    /(\d+(?:\.\d+)?)\s*אחוזים?\s*(?:תשואה|ריבית)/i,

    // Hebrew bare rate tied to a horizon: "ב-7% ל-20 שנה", "ב-7% למשך 20 שנה"
    /ב-?(\d+(?:\.\d+)?)\s*%\s*(?=ל?-?\s*\d+\s*(?:שנה|שנים)|למשך|במשך|בעוד)/i
  ];

  // Bare English rates ("at 6%", "assuming 8%", "6 percent", "6% a year"). A
  // percentage that follows inflation, fee, tax or withdrawal wording is not a return.
  const NOT_A_RETURN = /(?:inflation|fees?|tax(?:es)?|withdraw(?:al)?s?|expense|cost)\W+(?:\w+\W+){0,3}$/i;
  const bareEnglish = [
    /\b(?:at|assuming|assume|assumes|growing at|grows at|earning|earns)\s+([-−]?\d+(?:\.\d+)?)\s*(?:%|percent)/gi,
    /(\d+(?:\.\d+)?)\s*(?:%|percent)\s*(?:a\s+year|per\s+year|annually|yearly)/gi,
    /(\d+(?:\.\d+)?)\s*(?:%|percent)\s*(?:for|over)\s+(?:the\s+next\s+)?\d+\s*years?/gi,
  ];
  // Bare Hebrew rates ("ב-6 אחוז", "עם 6%"); a percentage after inflation, fee, tax or withdrawal wording is not a return.
  const NOT_A_RETURN_HE = /(?:אינפלציה|עמלה|עמלות|דמי ניהול|מס|משיכה|למשוך|הוצאות)\W+(?:[א-תa-z]+\W+){0,3}$/i;
  const bareHebrew = [/(?:^|[^א-ת])(?:ב-?|עם\s+)([-−]?\d+(?:\.\d+)?)\s*(?:%|אחוזים?|אחוז)(?![א-ת])/gi];
  const bare: RegExpMatchArray[] = [];
  for (const re of bareHebrew) {
    for (const m of normalized.matchAll(re)) {
      if (!NOT_A_RETURN_HE.test(normalized.slice(0, m.index ?? 0))) bare.push(m);
    }
  }
  for (const re of bareEnglish) {
    for (const m of normalized.matchAll(re)) {
      if (!NOT_A_RETURN.test(normalized.slice(0, m.index ?? 0))) bare.push(m);
    }
  }
  bare.sort((a, b) => (a.index ?? 0) - (b.index ?? 0));

  for (const match of [
    ...patterns.map((pattern) => normalized.match(pattern)),
    ...bare,
  ]) {
    if (!match) {
      continue;
    }

    const value = Number(match[1].replace("−", "-"));

    if (
      Number.isFinite(value) &&
      value >= -100 &&
      value <= 100
    ) {
      return value;
    }
  }

  return null;
}

// ---------------------------------------------------------------------------
// Scenario Builder
// ---------------------------------------------------------------------------

export function analyzeFinancialScenario(
  text: string
): FinancialScenario & {
  targetAmountSource: TargetAmountSource;
  withdrawalRatePct: number | null;
} {
  const currentAge =
    detectAge(text);

  const targetAge =
    detectTargetAge(text);

  const years =
    detectYears(
      text,
      currentAge,
      targetAge
    );

  const assetKey =
    detectAssetClass(text);

  const asset =
    ASSET_CLASSES.find(
      item => item.key === assetKey
    ) ??
    ASSET_CLASSES.find(
      item => item.key === "balanced"
    )!;

  const initialInvestment =
    Math.max(
      0,
      Number.isFinite(detectInitialAmount(text))
        ? detectInitialAmount(text)
        : 0
    );

  const initialInvestmentSpecified =
    detectInitialAmountSpecified(text);

  const targetMonthlyIncome =
    detectTargetMonthlyIncome(text);

  const monthlyContribution =
    Math.max(0, detectMonthlyContribution(text, targetMonthlyIncome));

  const explicitAnnualReturnPct =
    detectExplicitAnnualReturnPct(text);

  const resolvedTarget =
    resolveTargetAmount(
      text,
      targetMonthlyIncome,
      years
    );

  const withdrawalRatePct =
    resolvedTarget.source === "retirement_income"
      ? DEFAULT_WITHDRAWAL_RATE_PCT
      : null;

  return {
    initialInvestment,

  initialInvestmentSpecified,

    monthlyContribution,

    currentAge,

    targetAge,

    targetAmount:
      resolvedTarget.targetAmount,

    targetMonthlyIncome,

    years,

    assetClassKey:
      asset.key,

    annualReturnPct:
      explicitAnnualReturnPct ??
      asset.expectedReturnPct,

    goal:
      detectGoal(text),

    riskProfile:
      detectRiskProfile(
        asset.key,
        years
      ),

    confidence:
      calculateConfidence(
        initialInvestment,
        monthlyContribution,
        currentAge,
        years,
        asset.key,
        resolvedTarget.targetAmount,
        targetMonthlyIncome
      ).score,

    confidenceLevel:
      calculateConfidence(
        initialInvestment,
        monthlyContribution,
        currentAge,
        years,
        asset.key,
        resolvedTarget.targetAmount,
        targetMonthlyIncome
      ).level,

    confidenceReasons:
      calculateConfidence(
        initialInvestment,
        monthlyContribution,
        currentAge,
        years,
        asset.key,
        resolvedTarget.targetAmount,
        targetMonthlyIncome
      ).reasons,

    detectedInterests: [],

    targetAmountSource:
      resolvedTarget.source,

    withdrawalRatePct,

    currency:
      detectCurrency(text)

  };
}

// ---------------------------------------------------------------------------
// Projection Engine
// ---------------------------------------------------------------------------

export interface ProjectionPoint {
  year: number;
  contributed: number;
  balance: number;
  currency: string;
}

export interface ProjectionResult {
  finalBalance: number;
  totalContributed: number;
  growth: number;
  realValueAfterInflation: number;
  series: ProjectionPoint[];
  currency: string;
}

export function computeProjection(
  principal: number,
  monthlyContribution: number,
  years: number,
  annualReturnPct: number,
  inflationPct: number =
    DEFAULT_INFLATION_PCT,
  currency: string = "ILS"
): ProjectionResult {
  const safePrincipal =
    Math.max(
      0,
      Number.isFinite(principal)
        ? principal
        : 0
    );

  const safeMonthlyContribution =
    Math.max(
      0,
      Number.isFinite(monthlyContribution)
        ? monthlyContribution
        : 0
    );

  const safeYears =
    Math.max(
      0,
      Number.isFinite(years)
        ? years
        : 0
    );

  const safeAnnualReturn =
    Number.isFinite(annualReturnPct)
      ? annualReturnPct
      : 0;

  const monthlyRate =
    safeAnnualReturn / 100 / 12;

  const months =
    Math.max(
      0,
      Math.round(safeYears * 12)
    );

  let balance = safePrincipal;
  let contributed = safePrincipal;

  const series: ProjectionPoint[] = [
    {
      year: 0,
      contributed:
        Math.round(contributed),
      balance:
        Math.round(balance),
      currency
    }
  ];

  for (
    let month = 1;
    month <= months;
    month++
  ) {
    balance =
      balance *
      (1 + monthlyRate) +
      safeMonthlyContribution;

    contributed +=
      safeMonthlyContribution;

    if (
      month % 12 === 0 ||
      month === months
    ) {
      series.push({
        year:
          Number(
            (month / 12).toFixed(2)
          ),

        contributed:
          Math.round(contributed),

        balance:
          Math.round(balance),
        currency
      });
    }
  }

  const inflationFactor =
    Math.pow(
      1 + inflationPct / 100,
      safeYears
    );

  return {
    finalBalance:
      Math.round(balance),

    totalContributed:
      Math.round(contributed),

    growth:
      Math.round(
        balance - contributed
      ),

    realValueAfterInflation:
      Math.round(
        inflationFactor > 0
          ? balance / inflationFactor
          : balance
      ),

    series,
    currency
  };
}

// ---------------------------------------------------------------------------
// Goal Planner
// ---------------------------------------------------------------------------


// ---------------------------------------------------------------------------
// Required Monthly Contribution
//
// IMPORTANT:
// This formula uses the SAME monthly compounding convention
// as computeProjection().
//
// FV = P(1+r)^n + PMT[((1+r)^n - 1) / r]
//
// Therefore the monthly contribution calculated here can be
// plugged directly into computeProjection() and should reach
// approximately the requested target.
// ---------------------------------------------------------------------------

export function calculateRequiredMonthlyContribution(
  targetAmount: number,
  initialInvestment: number,
  years: number,
  annualReturnPct: number
): number {
  if (
    !Number.isFinite(targetAmount) ||
    targetAmount <= 0
  ) {
    return 0;
  }

  if (
    !Number.isFinite(initialInvestment) ||
    initialInvestment < 0
  ) {
    return 0;
  }

  if (
    !Number.isFinite(years) ||
    years <= 0
  ) {
    return 0;
  }

  if (
    !Number.isFinite(annualReturnPct)
  ) {
    return 0;
  }

  const months =
    Math.round(years * 12);

  if (months <= 0) {
    return 0;
  }

  const monthlyRate =
    annualReturnPct / 100 / 12;

  const futureInitial =
    initialInvestment *
    Math.pow(
      1 + monthlyRate,
      months
    );

  const remaining =
    targetAmount -
    futureInitial;

  if (remaining <= 0) {
    return 0;
  }

  if (monthlyRate === 0) {
    return Math.round(
      remaining / months
    );
  }

  const annuityFactor =
    (
      Math.pow(
        1 + monthlyRate,
        months
      ) - 1
    ) / monthlyRate;

  if (
    !Number.isFinite(annuityFactor) ||
    annuityFactor <= 0
  ) {
    return 0;
  }

  return Math.max(
    0,
    Math.round(
      remaining / annuityFactor
    )
  );
}

// ---------------------------------------------------------------------------
// Goal Planner Analysis
// ---------------------------------------------------------------------------


// ---------------------------------------------------------------------------
// Unified Financial Analysis
//
// This is the recommended single entry point for CalculatorPage.
// ---------------------------------------------------------------------------

// ---------------------------------------------------------------------------
// Explainable AI Result
//
// IMPORTANT:
// This object is derived from the financial analysis.
// UI components must display this result rather than
// recalculating risk, horizon or confidence themselves.
// ---------------------------------------------------------------------------

export interface AIExplanationResult {

  assetClassKey: string;

  assetLabel: string;

  annualReturnPct: number;

  horizon: HorizonAnalysis;

  riskProfile: RiskProfile;

  riskLabel: string;

  confidence: number;

  confidenceLevel: "high" | "medium" | "low";

  confidenceReasons: string[];

  goal: string;

  explanation: string;

  missingParameters: string[];

  identifiedParameters: string[];
}

export function buildAIExplanationResult(
  scenario: FinancialScenario & {
    targetAmountSource: TargetAmountSource;
    withdrawalRatePct: number | null;
  },
  language: "he" | "en" = "he"
): AIExplanationResult {

  const asset =
    ASSET_CLASSES.find(
      item => item.key === scenario.assetClassKey
    ) ??
    ASSET_CLASSES.find(
      item => item.key === "balanced"
    )!;

  const assetLabel =
    language === "en"
      ? asset.englishLabel
      : asset.label;

  const horizon =
    calculateHorizonAnalysis(
      scenario.years,
      language
    );

  const normalizedRiskProfile: RiskProfile =
    scenario.riskProfile === "low" ||
    scenario.riskProfile === "medium" ||
    scenario.riskProfile === "high"
      ? scenario.riskProfile
      : "medium";

  const confidenceResult =
    typeof scenario.confidence === "object"
      ? scenario.confidence
      : calculateConfidence(
          scenario.initialInvestment,
          scenario.monthlyContribution,
          scenario.currentAge,
          scenario.years,
          scenario.assetClassKey,
          scenario.targetAmount,
          scenario.targetMonthlyIncome
        );

  const missingParameters: string[] = [];
  const identifiedParameters: string[] = [];

  for (const reason of confidenceResult.reasons) {
    if (reason.endsWith("_missing")) {
      missingParameters.push(reason);
    } else if (reason.endsWith("_identified") || reason.endsWith("_default")) {
      identifiedParameters.push(reason);
    }
  }

  const explanation =
    language === "he"
      ? `המערכת ניתחה את התרחיש לפי אופק השקעה של ` +
        `${scenario.years} שנים, חשיפה ל-${assetLabel} ` +
        `ומטרת ${scenario.goal}.`
      : `The system analyzed the scenario based on a ` +
        `${scenario.years}-year investment horizon, ` +
        `exposure to ${assetLabel}, and a ${scenario.goal} goal.`;

  return {
    assetClassKey:
      scenario.assetClassKey,

    assetLabel:
      assetLabel,

    annualReturnPct:
      scenario.annualReturnPct,

    horizon,

    riskProfile: normalizedRiskProfile,
    riskLabel:
      getRiskLabel(normalizedRiskProfile, language),

    confidence:
      confidenceResult.score,

    confidenceLevel:
      confidenceResult.level,

    confidenceReasons:
      confidenceResult.reasons,

    goal:
      scenario.goal,

    explanation,

    missingParameters,

    identifiedParameters
  };
}

export interface ScenarioAnalysisResult {
  conservative: ProjectionResult;
  base: ProjectionResult;
  optimistic: ProjectionResult;
  conservativeReturn: number;
  baseReturn: number;
  optimisticReturn: number;
}

export function computeScenarioAnalysis(
  principal: number,
  monthlyContribution: number,
  years: number,
  baseReturnPct: number,
  inflationPct: number = DEFAULT_INFLATION_PCT,
  conservativeOffset: number = -3,
  optimisticOffset: number = 3
): ScenarioAnalysisResult {
  const safeBaseReturn =
    Number.isFinite(baseReturnPct)
      ? baseReturnPct
      : 7;

  const conservativeReturn = Math.max(0, safeBaseReturn + conservativeOffset);
  const optimisticReturn = Math.min(30, safeBaseReturn + optimisticOffset);

  return {
    conservative: computeProjection(principal, monthlyContribution, years, conservativeReturn, inflationPct),
    base: computeProjection(principal, monthlyContribution, years, safeBaseReturn, inflationPct),
    optimistic: computeProjection(principal, monthlyContribution, years, optimisticReturn, inflationPct),
    conservativeReturn,
    baseReturn: safeBaseReturn,
    optimisticReturn,
  };
}

export interface UnifiedFinancialAnalysis {
  scenario:
    FinancialScenario & {
      targetAmountSource: TargetAmountSource;
      withdrawalRatePct: number | null;
    };

  projection: ProjectionResult;

  aiExplanation: AIExplanationResult;

  goalPlan?: ReturnType<typeof analyzeFinancialGoal>;
}

export function analyzeFinancialScenarioWithProjection(
  text: string,
  language: "he" | "en" = "he"
): UnifiedFinancialAnalysis {
  const scenario =
    analyzeFinancialScenario(text);

  const projection =
    computeProjection(
      scenario.initialInvestment,
      scenario.monthlyContribution,
      scenario.years,
      scenario.annualReturnPct,
      DEFAULT_INFLATION_PCT,
      scenario.currency
    );
  const aiExplanation =
    buildAIExplanationResult(
      scenario,
      language
    );

  const targetAmount =
    scenario.targetAmount ?? 0;

  const goalPlan =
    targetAmount > 0
      ? analyzeFinancialGoal(
          scenario.initialInvestment,
          targetAmount,
          scenario.years,
          scenario.annualReturnPct,
          scenario.monthlyContribution
        )
      : undefined;

  return {
    scenario,
    projection,
    aiExplanation,
    goalPlan
  };
}

// ---------------------------------------------------------------------------
// Parser API
// ---------------------------------------------------------------------------

export function parseCalculatorQuery(
  rawText: string
): ParsedQuery {
  const scenario =
    analyzeFinancialScenario(rawText);

  return {
    age:
      scenario.currentAge,

    years:
      scenario.years,

    monthlyContribution:
      scenario.monthlyContribution,

    principal:
      scenario.initialInvestment,

    targetAmount:
      scenario.targetAmount,

    assetClassKey:
      scenario.assetClassKey,

    targetMonthlyIncome:
      scenario.targetMonthlyIncome,

    targetAmountSource:
      scenario.targetAmountSource
  };
}

// ---------------------------------------------------------------------------
// Calculator Presets
// ---------------------------------------------------------------------------

export const CALCULATOR_PRESETS = [
  "אני בן 27, יש לי 100 אלף שקל להשקיע ל-10 שנים במדד S&P 500",

  "אני בן 30, מפקיד 2000 שקל בחודש במדד עולמי עד גיל 60",

  "יש לי חצי מיליון ואני רוצה לפרוש בעוד 20 שנה",

  "אני בן 35 ורוצה לבנות הון לטווח ארוך",

  "אני חוסך לילד 1000 שקל בחודש עד גיל 18",

  "יש לי 300 אלף להשקיע ל-15 שנה ואני מוסיף 2000 שקל בחודש במדד S&P 500",

  "אני בן 27, יש לי 15 אלף שקל, אני מפקיד 10 אלף שקל בחודש, רוצה לפרוש בגיל 40 עם הכנסה של 10 אלף שקל בחודש, ומשקיע במדד S&P 500"
];

// ---------------------------------------------------------------------------
// Debug Helper
// ---------------------------------------------------------------------------

export function debugScenario(
  text: string
) {
  const analysis =
    analyzeFinancialScenarioWithProjection(text);

  return {
    text,
    scenario: analysis.scenario,
    projection: analysis.projection,};
}
