import { pick, type Lang } from '@/features/gapsheet/lib/i18n';

/**
 * Free-request table creation. Parsing is deterministic (regex over the request text,
 * Hebrew and English); nothing leaves the browser and no external AI is involved.
 * A matched request becomes a CREATE_SHEET action: a brand-new sheet with a bold
 * header row in row 1 and empty rows below. Existing sheets are never touched.
 */
const CREATE_TABLE_RE =
  /(?:טבלה|גיליון)\s+חדש[הא]?|\bnew\s+(?:table|sheet|spreadsheet)\b|(?:בנה|בני|תבנה|תבני|צור|צרי|תצור|תצרי|יצור|תיצור|תעשה|תעשי|תכין|תכיני|הכן|הכיני|פתח|פתחי|תפתח|תפתחי)\s+(?:לי\s+)?(?:טבלה|גיליון)|\b(?:create|build|make|start|open)\s+(?:me\s+)?(?:a\s+|an\s+)?(?:new\s+)?(?:table|sheet|spreadsheet)\b/i;

export function requestsNewTable(text: string): boolean {
  return CREATE_TABLE_RE.test(text);
}

export interface CreateTableSpec {
  name: string;
  headers: string[];
}

const FORBIDDEN_SHEET_CHARS = /[[\]:*?/\\']/g;
const MAX_HEADERS = 26;
const MAX_HEADER_LEN = 80;

function quotedParts(text: string): string[] {
  const out: string[] = [];
  const re = /["'״׳“”‘’]([^"'״׳“”‘’]{1,80})["'״׳“”‘’]/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text))) out.push(m[1].trim());
  return out.filter(Boolean);
}

function splitHeaderList(raw: string): string[] {
  return raw
    .split(/[,،؛;]/)
    .map((s) => s.trim())
    .filter(Boolean);
}

const genericHeader = (lang: Lang, i: number) => pick(lang, `עמודה ${i + 1}`, `Column ${i + 1}`);

/**
 * Parses a free create-table request into a sheet name and header list.
 * Returns null when nothing concrete enough to build was found; the caller then
 * asks what to create instead of guessing.
 */
export function parseCreateTable(text: string, lang: Lang, existingNames: string[]): CreateTableSpec | null {
  let rest = text;

  // Column count, e.g. "4 כותרות", "3 עמודות", "5 columns".
  let colCount: number | null = null;
  const countRe = /(\d{1,2})\s*(?:כותרות|כותרת|עמודות|עמודה|טורים|טור|columns?|headers?)/i;
  const cm = countRe.exec(rest);
  if (cm) {
    colCount = Math.max(1, Math.min(MAX_HEADERS, parseInt(cm[1], 10)));
    rest = rest.replace(cm[0], ' ');
  }
  // Row counts ("3 שורות", "10 rows") are accepted and ignored: the grid already shows empty rows.
  rest = rest.replace(/\d{1,3}\s*(?:שורות|שורה|rows?)/i, ' ');

  // Sheet name / topic, e.g. "טבלה של מלאי", "a table for expenses".
  let name = '';
  const nm = /(?:טבלה|גיליון)\s+של\s+([^,.;:"']+)|\b(?:table|sheet)\s+(?:for|of)\s+([^,.;:"']+)/i.exec(rest);
  if (nm) name = (nm[1] ?? nm[2] ?? '').trim().split(/\s+עם\s+|\s+with\s+/i)[0].trim();
  name = name.replace(FORBIDDEN_SHEET_CHARS, ' ').replace(/\s+/g, ' ').trim().slice(0, 31);
  if (!name) name = pick(lang, 'טבלה', 'Table');

  // Headers: quoted names first, then a comma-separated list after כותרות/עמודות/headers/columns.
  let headers = quotedParts(text);
  if (!headers.length) {
    const lm = /(?:כותרות|עמודות|טורים|headers?|columns?)\s*(?:של|:|-)?\s*([^.;]+)/i.exec(rest);
    if (lm) headers = splitHeaderList(lm[1]);
  }
  headers = headers
    .map((h) => h.replace(FORBIDDEN_SHEET_CHARS, ' ').replace(/\s+/g, ' ').trim().slice(0, MAX_HEADER_LEN))
    .filter(Boolean)
    .slice(0, MAX_HEADERS);

  if (!headers.length && colCount) {
    headers = Array.from({ length: colCount }, (_, i) => genericHeader(lang, i));
  }
  if (headers.length && colCount && headers.length < colCount) {
    for (let i = headers.length; i < colCount; i++) headers.push(genericHeader(lang, i));
  }
  if (!headers.length) return null;

  // Unique sheet name.
  const taken = new Set(existingNames.map((n) => n.toLowerCase()));
  let finalName = name;
  let n = 1;
  while (taken.has(finalName.toLowerCase())) finalName = `${name.slice(0, 28)} ${++n}`.slice(0, 31).trim();
  return { name: finalName, headers };
}

/** Shown when the request asks for a new table but gives neither headers nor a column count. */
export function newTableClarification(lang: Lang): { question: string; options: string[] } {
  return {
    question: pick(
      lang,
      'איזו טבלה ליצור? אפשר לכתוב למשל: "בנה טבלה עם כותרות: שם, מחיר, כמות" או "בנה טבלה עם 4 עמודות".',
      'What table should I create? For example: "Build a table with headers: Name, Price, Qty" or "Build a table with 4 columns".',
    ),
    options: [
      pick(lang, 'בנה טבלה עם כותרות: שם, מחיר, כמות', 'Build a table with headers: Name, Price, Qty'),
      pick(lang, 'בנה טבלה עם 4 עמודות', 'Build a table with 4 columns'),
    ],
  };
}

export function newTableMessage(lang: Lang): string {
  return newTableClarification(lang).question;
}
