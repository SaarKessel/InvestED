import { useEffect, useState } from "react";
import "./HomeMarketStrip.css";

const credit = "https://opentrader.markets/embed.html";
const symbols = ["AMEX:SPY", "NASDAQ:QQQ", "NASDAQ:AAPL", "NASDAQ:MSFT", "NASDAQ:NVDA", "NASDAQ:AMZN", "NASDAQ:TSLA"];
const colors = { background: "#231c16", text: "#fff4e2", accent: "#f2c77d", up: "#91e0b3", down: "#ff9b9b", border: "#55432d" };
const motionQuery = "(prefers-reduced-motion: reduce)";

// Only the vendor iframe loads external content. It receives fixed public symbols,
// not app state, a user identifier, a question, or a URL derived from user input.
function frameUrl(reduced: boolean) {
  return "https://demo.opentrader.markets/?view=embed#" + encodeURIComponent(JSON.stringify({
    widget: "ticker-tape", symbols, direction: reduced ? "vertical" : "horizontal", hideLogos: true, theme: "dark", colors,
  }));
}

export function HomeMarketStrip({ he }: { he: boolean }) {
  const [open, setOpen] = useState(false);
  const [reduced, setReduced] = useState(() => window.matchMedia?.(motionQuery).matches ?? false);
  useEffect(() => {
    const query = window.matchMedia?.(motionQuery);
    if (!query) return;
    const onChange = () => setReduced(query.matches);
    onChange();
    query.addEventListener?.("change", onChange);
    return () => query.removeEventListener?.("change", onChange);
  }, []);
  const hide = he ? "הסתרת מחירים" : "Hide quotes";
  const show = he ? "הצגת מחירים" : "Show quotes";
  const delay = he ? "עיכוב של 15 דקות" : "15-minute delay";
  return <section className="home-market-strip" data-market-strip data-open={open} data-layout={reduced ? "static" : "tape"} aria-label={he ? "מחירי מדדים ומניות בארה״ב" : "US market quotes"}>
    <button type="button" className="home-market-strip__toggle" aria-label={open ? hide : show} title={open ? hide : undefined} aria-expanded={open} aria-controls="home-market-quotes" onClick={() => setOpen(current => !current)}>
      {open ? <span aria-hidden="true">×</span> : show}
    </button>
    <div id="home-market-quotes" className="home-market-strip__quotes" hidden={!open}>
      {open && <iframe className="home-market-strip__frame" data-layout={reduced ? "static" : "tape"} title={he ? "מחירים מושהים של מניות וקרנות בארה״ב" : "Delayed US equity and fund quotes"} src={frameUrl(reduced)} sandbox="allow-scripts allow-same-origin" referrerPolicy="no-referrer" allow="microphone 'none'; camera 'none'; geolocation 'none'; clipboard-read 'none'; clipboard-write 'none'; fullscreen 'none'" />}
    </div>
    <div className="home-market-strip__meta">
      <span title={delay} aria-label={delay}>{he ? <>עיכוב <bdi dir="ltr">15</bdi> דק׳</> : "15m delay"}</span>
      <a href={credit} rel="noreferrer" target="_blank"><bdi dir="ltr">OpenTrader</bdi></a>
      {!open && <a href="https://opentrader.markets/privacy.html" rel="noreferrer" target="_blank" aria-label={he ? "פרטיות ספק הנתונים" : "Provider privacy"}>{he ? "פרטיות" : "Privacy"}</a>}
    </div>
  </section>;
}
