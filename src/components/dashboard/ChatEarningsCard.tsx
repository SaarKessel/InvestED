import { useLanguage } from "@/context/languageContext";
import { EARNINGS_METRIC_LABEL, formatEarningsPeriod, formatEarningsValue, type EarningsAnswer } from "@/lib/copilot/earningsDesk";

const REFUSAL_TEXT: Record<string, { en: string; he: string }> = {
  "unsupported-company": {
    en: "That company is outside this desk's current coverage (ten large US companies). I am not guessing a figure.",
    he: "החברה הזו מחוץ לכיסוי הנוכחי של השולחן (עשר חברות אמריקאיות גדולות). אני לא מנחשת נתון.",
  },
  "unsupported-metric": {
    en: "That metric is not in this desk yet (revenue, operating income, net income, diluted EPS and operating cash flow, plus computed margins). I am not substituting a different metric.",
    he: "המדד הזה עוד לא בשולחן הזה (הכנסות, רווח תפעולי, רווח נקי, רווח מדולל למניה ותזרים תפעולי, ועוד שוליים מחושבים). אני לא מחליפה אותו במדד אחר.",
  },
  "unsupported-scope": {
    en: "This view covers reported GAAP figures for one company. Ask for a specific fiscal year or quarter and one metric, or compare it with the same period one year earlier.",
    he: "כאן אפשר לבדוק נתונים שדווחו לפי כללי החשבונאות האמריקאיים לחברה אחת. אפשר לבחור מדד אחד ושנת כספים או רבעון, או להשוות לתקופה המקבילה בשנה הקודמת.",
  },
  "not-reported": {
    en: "I could not verify this metric for that period in the SEC data covered here. I will not show a number from a different period.",
    he: "לא מצאתי בנתוני ה־SEC שבכיסוי נתון מאומת למדד ולתקופה שביקשתם. לא אציג מספר מתקופה אחרת.",
  },
  "not-yet-reported": {
    en: "I have not found a filing for that period in the data covered here yet. I will not estimate a figure.",
    he: "עוד לא מצאתי דוח לתקופה הזו בנתונים שבכיסוי. לא אציג הערכה.",
  },
  "ytd-only": {
    en: "The SEC data covered here shows only a year-to-date figure, not a standalone quarter. I will not substitute one for the other.",
    he: "בנתוני ה־SEC שבכיסוי מצאתי רק נתון מצטבר מתחילת השנה, לא נתון לרבעון בנפרד. לא אחליף תקופה אחת באחרת.",
  },
};

/** One reported figure (or an honest refusal) from a company's SEC filings, with period and citation. */
export function ChatEarningsCard({ data }: { data: EarningsAnswer }) {
  const { language } = useLanguage();
  const he = language === "he";
  const lang = he ? "he" : "en";
  const metricLabel = EARNINGS_METRIC_LABEL[data.metric][lang];
  if (data.status === "refused") {
    const reason = REFUSAL_TEXT[data.reason ?? "not-reported"];
    return (
      <div className="mt-3 rounded-lg border border-border/70 bg-background/70 p-3 text-xs" data-testid="earnings-card">
        <p className="font-semibold">{data.company.name[lang] || data.company.entity} · {metricLabel}</p>
        <p className="mt-1 text-muted-foreground">{reason[lang]}</p>
        {data.latestAvailableEnd && (
          <p className="mt-1 text-muted-foreground">
            {he ? <>תקופת הדיווח האחרונה שנמצאה מסתיימת ב־<bdi dir="ltr">{data.latestAvailableEnd}</bdi>. אין בכך אישור שהמדד המבוקש זמין.</> : <>Latest period found in the available data: {data.latestAvailableEnd}. This does not establish availability of the requested metric.</>}
          </p>
        )}
      </div>
    );
  }
  return (
    <div className="mt-3 rounded-lg border border-border/70 bg-background/70 p-3 text-xs" data-testid="earnings-card">
      <p className="font-semibold">{data.company.name[lang]} · {metricLabel}</p>
      {data.margin ? (
        <>
          <p className="mt-1 text-base font-semibold"><bdi dir="ltr">{data.margin.marginPct}%</bdi></p>
          <p className="mt-1 text-muted-foreground">{data.period ? formatEarningsPeriod(data.period, he) : ""}</p>
          <p className="mt-1 text-muted-foreground" dir="ltr">
            <bdi>{formatEarningsValue(data.margin.numerator.value, "USD", he)}</bdi> ÷ <bdi>{formatEarningsValue(data.margin.denominator.value, "USD", he)}</bdi> × 100
          </p>
          <p className="mt-1 text-muted-foreground">
            {he
              ? "מחושב: רווח חלקי הכנסות, לפי הנתונים שדווחו. שני המספרים מאותה תקופה ומאותו דוח."
              : "Computed: profit over revenue, from the reported figures. Both numbers are from the same period and filing."}
          </p>
        </>
      ) : (
        <>
          <p className="mt-1 text-base font-semibold"><bdi>{data.value !== undefined ? formatEarningsValue(data.value, data.unit ?? "USD", he) : ""}</bdi></p>
          <p className="mt-1 text-muted-foreground">{data.period ? formatEarningsPeriod(data.period, he) : ""}</p>
          {data.compare && (
            <p className="mt-1" dir="ltr">
              <span className="font-medium">{data.compare.changePct > 0 ? "+" : ""}{data.compare.changePct}%</span>{" "}
              <span className="text-muted-foreground">
                {he ? "מול" : "vs"} {formatEarningsValue(data.compare.prior.value, data.unit ?? "USD", he)} ({data.compare.prior.end})
              </span>
              {data.compare.prior.citation && <> · <a href={data.compare.prior.citation.url} target="_blank" rel="noreferrer" className="underline">{he ? "דוח התקופה הקודמת" : "Prior-period filing"}</a></>}
            </p>
          )}
          {data.compare && <p className="mt-1 text-muted-foreground">{he ? "שינוי באחוזים: ההפרש בין הנתונים חלקי הערך המוחלט של הנתון הקודם, כפול 100." : "Percent change: the difference divided by the absolute prior value, multiplied by 100."}</p>}
          {data.compare === null && data.period && (
            <p className="mt-1 text-muted-foreground">
              {he ? "כפי שדווח, בלי שינוי מחושב." : "As reported; no computed change."}
            </p>
          )}
        </>
      )}
      {data.citation && (
        <p className="mt-2 text-muted-foreground">
          {he
            ? <>מקור: <bdi dir="ltr">{data.company.entity}</bdi>, טופס <bdi dir="ltr">{data.citation.form}</bdi> שהוגש ב־<bdi dir="ltr">{data.citation.filed}</bdi>, לפי כללי החשבונאות האמריקאיים. </>
            : <>Source: {data.company.entity} Form {data.citation.form}, filed <span dir="ltr">{data.citation.filed}</span>, GAAP as reported. </>}
          <a href={data.citation.url} target="_blank" rel="noreferrer" className="underline">{he ? "לדוח ב־SEC" : "Open SEC filing"}</a>{" · "}
          <bdi dir="ltr">{data.citation.accn}</bdi>
        </p>
      )}
    </div>
  );
}
