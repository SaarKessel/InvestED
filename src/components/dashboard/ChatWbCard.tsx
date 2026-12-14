import { useLanguage } from "@/context/languageContext";
import { fmt } from "@/lib/copilot/mathDesk";
import { formatWbValue, wbLabel, type WbResult } from "@/lib/copilot/worldBankDesk";

/** Yearly country statistic with the year of every value and the source line (World Bank, CC BY 4.0). */
export function ChatWbCard({ data }: { data: WbResult }) {
  const { language } = useLanguage();
  const lang = language === "he" ? "he" : "en";
  const he = lang === "he";
  const show = (value: number | null) => value === null ? (he ? "אין נתון" : "No data") : data.indicator === "gdp" ? formatWbValue("gdp", value) : `${fmt(Number(value.toFixed(data.comparison ? 2 : 1)))}%`;
  const label = wbLabel(data.indicator)[lang];
  const right = data.compareWith?.countryName[lang];
  const left = data.countryName[lang];
  const years = data.years ? `${data.years.start}–${data.years.end}` : null;
  return (
    <div className="mt-3 rounded-lg border border-border/70 bg-background/70 p-3 text-xs" data-testid={right ? "wb-comparison-card" : "wb-card"}>
      <p className="font-semibold">{right ? label : `${left} · ${label}`}{years && <span>{" · "}<bdi>{data.years!.start === data.years!.end ? data.years!.start : years}</bdi></span>}</p>
      {right && data.comparison ? <table className="mt-2 w-full table-fixed text-center">
        <caption className="sr-only">{he ? "השוואת נתונים שנתיים" : "Comparison of annual observations"}</caption>
        <thead><tr><th scope="col" className="py-1">{he ? "שנה" : "Year"}</th><th scope="col">{left}</th><th scope="col">{right}</th></tr></thead>
        <tbody>{data.comparison.map(({year,left:a,right:b}) => <tr className="border-t border-border/60" key={year}>
          <th scope="row" className="py-1 font-normal"><bdi>{year}</bdi></th><td><bdi>{show(a)}</bdi></td><td><bdi>{show(b)}</bdi></td>
        </tr>)}</tbody>
      </table> : <div className="mt-2 grid grid-cols-3 gap-3 sm:grid-cols-6" dir="ltr">
        {(data.window ?? data.points).map(p => <div key={p.year}><p className="text-muted-foreground">{p.year}</p><p className="mt-0.5 text-sm font-semibold"><bdi>{show(p.value)}</bdi></p></div>)}
      </div>}
    </div>
  );
}
