/**
 * Plain arithmetic from one sentence. A small recursive-descent parser, no eval,
 * no model. Handles + - * / ^ ( ), "X% of Y", k/m/b suffixes, sqrt/abs/round/min/max
 * and common English and Hebrew operator words. Steps are shown so every result can be re-checked.
 */
export interface MathStep { expr: string; value: number }
export interface MathDeskResult { ok: boolean; expression: string; value?: number; steps: MathStep[]; error?: "divide_by_zero" | "unparseable" | "too_large" }

const WORDS: [RegExp, string][] = [
  [/(?:^|\s)(?:what is|what's|calculate|compute|how much is|solve|eval(?:uate)?)\s*:?/gi, " "],
  [/(?:^|\s)(?:מה זה|כמה זה|כמה יוצא|כמה הם|חשב(?:י)?|תחשב(?:י)?|חישוב)\s*:?/g, " "],
  [/\bto the power of\b/gi, "^"], [/\bdivided by\b/gi, "/"], [/\bmultiplied by\b/gi, "*"],
  [/(?<=\d)\s*\b(?:percent|per\s*cent|pct)\b/gi, "%"], [/(?<=\d)\s*(?:אחוזים|אחוז)(?![א-ת])/g, "%"], [/\bplus\b/gi, "+"], [/\bminus\b/gi, "-"], [/\btimes\b/gi, "*"], [/\bover\b/gi, "/"],
  [/(?<![א-ת])(?:ועוד|פלוס)(?![א-ת])/g, "+"], [/(?<![א-ת])מינוס(?![א-ת])/g, "-"], [/(?<![א-ת])פחות(?![א-ת])/g, "-"], [/(?<![א-ת])כפול(?![א-ת])/g, "*"], [/(?<![א-ת])חלקי(?![א-ת])/g, "/"],
  [/(?<![א-ת])בחזקת(?![א-ת])/g, "^"], [/(?<![א-ת])מתוך(?![א-ת])/g, " of "],
  [/(?<=[\d)]\s*)[×x✕](?=\s*[\d(.])/gi, "*"], [/×|✕/g, "*"], [/÷/g, "/"], [/\*\*/g, "^"], [/[−–]/g, "-"], [/[=?؟]/g, " "], [/[$€£₪]/g, ""],
];

/** Remove thousands separators ("1,000") but keep commas that separate function arguments ("fv(6,10,500,1000)"). */
function stripGroupCommas(s: string): string {
  let out = "";
  let depthInCall = 0;
  const stack: boolean[] = [];
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (c === "(") {
      const isCall = /[a-z]\s*$/i.test(s.slice(0, i));
      stack.push(isCall);
      if (isCall) depthInCall++;
    } else if (c === ")") {
      if (stack.pop()) depthInCall--;
    } else if (c === "," && depthInCall === 0 && /\d$/.test(out) && /^\d{3}(?!\d)/.test(s.slice(i + 1))) {
      continue;
    }
    out += c;
  }
  return out;
}

function normalize(raw: string): string {
  let s = ` ${raw} `;
  for (const [re, to] of WORDS) s = s.replace(re, to);
  s = stripGroupCommas(s);
  // "1 000 + 500": digits written with space (or nbsp) thousands are one number; two bare numbers were never a valid expression
  s = s.replace(/(\d)[ \u00a0\u202f](?=\d{3}(?!\d))/g, "$1").replace(/(\d)[ \u00a0\u202f](?=\d{3}(?!\d))/g, "$1");
  // "200 + 15%" and "100 - 20%" as a whole expression: add or take off that percent of the first number.
  s = s.replace(/^\s*(\d+(?:\.\d+)?)\s*([+-])\s*(\d+(?:\.\d+)?)\s*%\s*$/, "$1$2$1*($3/100)");
  s = s.replace(/(\d+(?:\.\d+)?)\s*%\s*(?:of|from|מ-?|של)\s*/gi, "($1/100)*");
  s = s.replace(/(\d+(?:\.\d+)?)\s*%/g, "($1/100)");
  s = s.replace(/(\d+(?:\.\d+)?)\s*([kmb])\b/gi, (_m, n: string, u: string) => `(${n}*${{ k: 1e3, m: 1e6, b: 1e9 }[u.toLowerCase() as "k"]})`);
  return s.replace(/\s+/g, " ").trim();
}

const FN: Record<string, (...a: number[]) => number> = { sqrt: Math.sqrt, abs: Math.abs, round: Math.round, min: Math.min, max: Math.max, pow: Math.pow,
  /** cagr(start, end, years) in percent */
  cagr: (a, b, y) => { if (!(a > 0) || !(y > 0)) throw new Error("unparseable"); return (Math.pow(b / a, 1 / y) - 1) * 100; },
  /** pmt(loan, annualPct, years): fixed monthly payment, monthly compounding */
  pmt: (loan, pct, y) => { const n = Math.round(y * 12); if (!(n > 0)) throw new Error("unparseable"); const r = pct / 1200; return r === 0 ? loan / n : (loan * r) / (1 - Math.pow(1 + r, -n)); },
  /** fv(annualPct, years, monthly, start): monthly compounding, deposits at month end */
  fv: (pct, y, m, st = 0) => { const n = Math.round(y * 12), r = pct / 1200; return r === 0 ? st + m * n : st * Math.pow(1 + r, n) + (m * (Math.pow(1 + r, n) - 1)) / r; },
  /** real(nominalPct, inflationPct): real return in percent */
  real: (nom, inf) => ((1 + nom / 100) / (1 + inf / 100) - 1) * 100,
};

const ARITY: Record<string, readonly [number, number]> = { sqrt:[1,1], abs:[1,1], round:[1,1], min:[1,Number.MAX_SAFE_INTEGER], max:[1,Number.MAX_SAFE_INTEGER], pow:[2,2], cagr:[3,3], pmt:[3,3], fv:[3,4], real:[2,2] };

class Parser {
  i = 0; steps: MathStep[] = [];
  constructor(private s: string) {}
  private ws() { while (this.s[this.i] === " ") this.i++; }
  private peek() { this.ws(); return this.s[this.i]; }
  done() { this.ws(); return this.i >= this.s.length; }
  expr(): number {
    let v = this.term();
    for (;;) { const c = this.peek(); if (c !== "+" && c !== "-") return v; this.i++; const r = this.term(); const before = `${fmt(v)} ${c} ${fmt(r)}`; v = c === "+" ? v + r : v - r; this.steps.push({ expr: before, value: v }); }
  }
  term(): number {
    let v = this.unary();
    for (;;) {
      const c = this.peek(); if (c !== "*" && c !== "/") return v; this.i++;
      const r = this.unary(); if (c === "/" && r === 0) throw new Error("divide_by_zero");
      const before = `${fmt(v)} ${c} ${fmt(r)}`; v = c === "*" ? v * r : v / r; this.steps.push({ expr: before, value: v });
    }
  }
  pow(): number {
    const base = this.atom();
    if (this.peek() === "^") { this.i++; const e = this.unary(); const v = Math.pow(base, e); this.steps.push({ expr: `${fmt(base)} ^ ${fmt(e)}`, value: v }); return v; }
    return base;
  }
  unary(): number { const c = this.peek(); if (c === "-") { this.i++; return -this.unary(); } if (c === "+") { this.i++; return this.unary(); } return this.pow(); }
  atom(): number {
    const c = this.peek();
    if (c === "(") { this.i++; const v = this.expr(); if (this.peek() !== ")") throw new Error("unparseable"); this.i++; return v; }
    const num = /^\d+(?:\.\d+)?|^\.\d+/.exec(this.s.slice(this.i));
    if (num) { this.i += num[0].length; return Number(num[0]); }
    const fn = /^[a-z]+/i.exec(this.s.slice(this.i));
    if (fn && Object.prototype.hasOwnProperty.call(FN, fn[0].toLowerCase())) {
      const name = fn[0].toLowerCase();
      this.i += fn[0].length; if (this.peek() !== "(") throw new Error("unparseable"); this.i++;
      const args = [this.expr()]; while (this.peek() === ",") { this.i++; args.push(this.expr()); }
      if (this.peek() !== ")") throw new Error("unparseable"); this.i++;
      const [min, max] = ARITY[name];
      if (args.length < min || args.length > max || args.some(x => !Number.isFinite(x))) throw new Error("unparseable");
      const v = FN[name](...args); this.steps.push({ expr: `${name}(${args.map(fmt).join(", ")})`, value: v }); return v;
    }
    throw new Error("unparseable");
  }
}

export function fmt(n: number): string {
  if (!Number.isFinite(n)) return String(n);
  const r = Math.abs(n) >= 1e15 ? n.toExponential(6) : String(Number(n.toFixed(8)));
  if (/e/.test(r)) return r;
  const [i, d] = r.split(".");
  return i.replace(/\B(?=(\d{3})+(?!\d))/g, ",") + (d ? `.${d}` : "");
}

/** Only fires when the whole sentence is arithmetic: at least two numbers (or a function) and an operator. */
export function runMathDesk(text: string): MathDeskResult | null {
  const s = normalize(text);
  if (!s || /[א-תa-wyz]{2,}/i.test(s.replace(/\b(?:sqrt|abs|round|min|max|pow|cagr|pmt|fv|real|of)\b/gi, ""))) return null;
  const numbers = s.match(/\d+(?:\.\d+)?/g) ?? [];
  const hasFn = /\b(?:sqrt|abs|round|min|max|pow|cagr|pmt|fv|real)\s*\(/i.test(s);
  if (!/[+\-*/^]/.test(s.replace(/^-/, "")) && !hasFn) return null;
  if (numbers.length < 2 && !hasFn) return null;
  if (!/^[\d\s+\-*/^().,%a-z]+$/i.test(s)) return null;
  const p = new Parser(s.replace(/\bof\b/gi, "*"));
  try {
    const v = p.expr();
    if (!p.done()) throw new Error("unparseable");
    if (!Number.isFinite(v)) throw new Error("too_large");
    return { ok: true, expression: s, value: v, steps: p.steps.slice(0, 12) };
  } catch (e) {
    const m = (e as Error).message;
    return { ok: false, expression: s, steps: [], error: m === "divide_by_zero" || m === "too_large" ? m : "unparseable" };
  }
}
