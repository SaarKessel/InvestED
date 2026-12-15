import { useLanguage } from "@/context/languageContext";
import { STATE_LABEL, type Provenance } from "@/lib/intelligence/envelope";

/** One provenance line for any tool result: state, source, as-of date, license, assumptions, caveat. Built from data, never typed per card. */
export function ChatProvenance({ prov }: { prov: Provenance }) {
  const { language } = useLanguage();
  const l = language === "he" ? "he" : "en";
  const he = l === "he";
  const at = prov.asOf;
  const parsed = at && /^\d{4}-\d{2}-\d{2}T/.test(at) ? new Date(at) : null;
  const time = parsed && Number.isFinite(parsed.valueOf())
    ? parsed.toLocaleString(he ? "he-IL" : "en-GB", { timeZone: "Asia/Jerusalem", dateStyle:"medium", timeStyle:"short" }) : at;
  return (
    <div className="orbit-source-strip mt-3 text-xs leading-5 text-muted-foreground" data-testid="provenance" role="group" aria-label={he ? "מקור הנתון" : "Data source"}>
      <div className="orbit-source-row flex flex-wrap items-center gap-x-2 gap-y-1">
        <span className="orbit-source-badge rounded-full border border-border px-2 py-0.5 font-semibold">{STATE_LABEL[prov.state][l]}</span>
        <span className="font-semibold">{prov.source[l]}</span>
        {at && <span>{he ? "נכון ל־" : "As of "}<time dateTime={at}><bdi>{time}</bdi></time>{parsed && time !== at ? (he ? " (שעון ישראל)" : " (Israel time)") : ""}</span>}
        {prov.license && <span>{he ? "רישיון" : "License"} {prov.license}</span>}
      </div>
      {prov.note && <p className="mt-1">{prov.note[l]}</p>}
      {prov.assumptions?.map((a, i) => <p key={i} className="mt-1">{a[l]}</p>)}
    </div>
  );
}
