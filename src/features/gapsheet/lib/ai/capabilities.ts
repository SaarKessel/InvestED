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
  /** Fictitious sample rows, present only when the request asked for data. */
  rows?: (string | number)[][];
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

const HE_NAMES = ['דנה', 'יוסי', 'מיכל', 'אבי', 'נועה', 'עומר', 'תמר', 'רועי', 'מאיה', 'איתי'];
const EN_NAMES = ['Dana', 'Yossi', 'Michal', 'Avi', 'Noa', 'Omer', 'Tamar', 'Roi', 'Maya', 'Itay'];

/** Deterministic fictitious value for a header, stable per header and row index. Never a formula. */
function sampleValue(header: string, i: number, lang: Lang): string | number {
  const h = header.toLowerCase();
  if (/מחיר|עלות|price|cost/.test(h)) return 10 + ((i * 37 + 13) % 490);
  if (/כמות|יחידות|qty|quantity|units/.test(h)) return 1 + ((i * 7 + 3) % 50);
  if (/מלאי|stock|inventory/.test(h)) return (i * 11 + 5) % 100;
  if (/תאריך|date/.test(h)) return `2026-01-${String(1 + ((i * 5) % 28)).padStart(2, '0')}`;
  if (/טלפון|נייד|פלאפון|phone/.test(h)) return `050-1234${String(100 + i).slice(-3)}`;
  if (/סטטוס|status/.test(h)) return pick(lang, ['פעיל', 'ממתין', 'הושלם'][i % 3], ['Active', 'Pending', 'Done'][i % 3]);
  if (/ספק|supplier|vendor/.test(h)) return pick(lang, `ספק ${'אבגד'[i % 4]}`, `Supplier ${'ABCD'[i % 4]}`);
  if (/קטגוריה|סוג|category|type/.test(h)) return pick(lang, `קטגוריה ${(i % 3) + 1}`, `Category ${(i % 3) + 1}`);
  if (/דוא"?ל|אימייל|מייל|email|e-mail/.test(h)) return `user${i + 1}@example.com`;
  if (/הערות|הערה|notes?|remarks?|comment/.test(h)) return pick(lang, `הערה ${i + 1}`, `Note ${i + 1}`);
  if (/עיר|city/.test(h)) return pick(lang, ['תל אביב', 'חיפה', 'ירושלים', 'באר שבע'][i % 4], ['Tel Aviv', 'Haifa', 'Jerusalem', 'Eilat'][i % 4]);
  if (/שם|name/.test(h)) return pick(lang, HE_NAMES[i % HE_NAMES.length], EN_NAMES[i % EN_NAMES.length]);
  return `${header} ${i + 1}`;
}

function sampleRows(headers: string[], count: number, lang: Lang): (string | number)[][] {
  return Array.from({ length: count }, (_, i) => headers.map((h) => sampleValue(h, i, lang)));
}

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
  // Sample data: "עם 5 שורות של נתונים פיקטיביים", "with 10 rows of sample data".
  const dataWanted = /נתונים|פיקטיבי|דוגמאות|לדוגמה|sample|fake|dummy/i.test(text);
  const rowsM = /(\d{1,2})\s*(?:שורות|שורה|rows?)/i.exec(text);
  const dataRowCount = dataWanted ? Math.min(20, rowsM ? parseInt(rowsM[1], 10) : 5) : 0;
  // Remove the whole rows/data clause so it cannot leak into the header list.
  rest = rest
    .replace(/[,،]?\s*(?:ו|and\s+)?עם\s*\d{1,2}\s*(?:שורות|שורה)[^,.;]*/i, ' ')
    .replace(/[,،]?\s*(?:ו|and\s+)?עם\s*(?:נתונים|דוגמאות)[^,.;]*/i, ' ')
    .replace(/[,،]?\s*(?:and\s+)?with\s*\d{1,2}\s*rows?[^,.;]*/i, ' ')
    .replace(/[,،]?\s*(?:and\s+)?with\s*(?:sample|fake|dummy|example)\s+(?:data|rows)[^,.;]*/i, ' ')
    .replace(/\d{1,3}\s*(?:שורות|שורה|rows?)/i, ' ');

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
    .map((h) => h.replace(/^(?:ו|עם|ועם|וגם|של|and|with|of)\s+/i, '').replace(/\s+(?:ו|עם|ועם|וגם|של|and|with|of)$/i, '').trim())
    .filter(Boolean)
    .slice(0, MAX_HEADERS);

  if (!headers.length && colCount) {
    headers = Array.from({ length: colCount }, (_, i) => genericHeader(lang, i));
  }
  if (headers.length && colCount && headers.length < colCount) {
    for (let i = headers.length; i < colCount; i++) headers.push(genericHeader(lang, i));
  }
  if (!headers.length) return null;

  const rows = dataRowCount > 0 ? sampleRows(headers, dataRowCount, lang) : undefined;

  // Unique sheet name.
  const taken = new Set(existingNames.map((n) => n.toLowerCase()));
  let finalName = name;
  let n = 1;
  while (taken.has(finalName.toLowerCase())) finalName = `${name.slice(0, 28)} ${++n}`.slice(0, 31).trim();
  return { name: finalName, headers, rows };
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
