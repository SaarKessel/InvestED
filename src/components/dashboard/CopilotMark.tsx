import { useId } from "react";

/** Static bot mark, separate from the InvestED product logo. */
export function CopilotMark({ compact = false }: { compact?: boolean }) {
  const id = useId();
  return (
    <svg className={compact ? "copilot-avatar" : "copilot-mark"} viewBox={compact ? "31 37 138 118" : "0 0 200 200"} fill="none" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id={`${id}-shell`} x1="46" x2="148" y1="60" y2="146" gradientUnits="userSpaceOnUse">
          <stop stopColor="#3b4d84"/><stop offset=".55" stopColor="#222b54"/><stop offset="1" stopColor="#151b39"/>
        </linearGradient>
        <linearGradient id={`${id}-eye`} x1="80" x2="124" y1="100" y2="111" gradientUnits="userSpaceOnUse">
          <stop stopColor="#c7f5f1"/><stop offset="1" stopColor="#97cafd"/>
        </linearGradient>
      </defs>
      {!compact && <g><circle cx="100" cy="100" r="86" stroke="#cfd9ec"/>
      <path d="M26 63a83 83 0 0 1 43-39m62 152a83 83 0 0 0 43-39" stroke="#9db1dc" strokeWidth="1.5" strokeLinecap="round"/>
      <circle cx="176" cy="61" r="3" fill="#9bb9e2"/></g>}
      <path d="M100 65V52" stroke="#495f96" strokeWidth="4" strokeLinecap="round"/>
      <circle cx="100" cy="49" r="5" fill="#526eab"/>
      <path d="M49 100h-7m109 0h7" stroke="#5976a9" strokeWidth="6" strokeLinecap="round"/>
      <rect x="49" y="66" width="102" height="73" rx="28" fill={`url(#${id}-shell)`} stroke="#879ccc" strokeWidth="2"/>
      <rect x="61" y="79" width="78" height="47" rx="18" fill="#131a36" stroke="#7382ae"/>
      <rect x="78" y="96" width="10" height="13" rx="5" fill={`url(#${id}-eye)`}/>
      <rect x="112" y="96" width="10" height="13" rx="5" fill={`url(#${id}-eye)`}/>
    </svg>
  );
}
