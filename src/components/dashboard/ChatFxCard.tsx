import { useLanguage } from "@/context/languageContext";
import { fmt } from "@/lib/copilot/mathDesk";
import type { FxResult } from "@/lib/copilot/fxDesk";

/** Reference-rate conversion. Rate and date come from the ECB via Frankfurter; the card says it is not a live quote. */
export function ChatFxCard({ data }: { data: FxResult }) {
  const { language } = useLanguage();
  const he = language === "he";
  return (
    <div className="mt-3 rounded-lg border border-border/70 bg-background/70 p-3 text-xs" data-testid="fx-card">
      <p className="font-semibold">{he ? "המרת מטבע" : "Currency conversion"}</p>
      <p className="mt-2 text-lg font-semibold" dir="ltr">{fmt(data.amount)} {data.from} = {fmt(Number(data.result.toFixed(4)))} {data.to}</p>
      <p className="mt-1 font-mono text-muted-foreground" dir="ltr">1 {data.from} = {fmt(data.rate)} {data.to}</p>
      {data.requestedDate && <p className="mt-2 text-muted-foreground" data-testid="fx-historical-date">
        {he ? "תאריך מבוקש: " : "Requested: "}<bdi className="whitespace-nowrap">{data.requestedDate}</bdi>{" · "}
        {he ? "תאריך שער הייחוס: " : "Reference-rate date: "}<bdi className="whitespace-nowrap">{data.date}</bdi>
        {data.requestedDate !== data.date && <span className="block mt-1">{he ? "לא פורסם שער לאותו יום אצל הספק. מוצג השער הקודם הזמין." : "The provider had no rate for that day. This is the previous available reference rate."}</span>}
      </p>}
    </div>
  );
}
