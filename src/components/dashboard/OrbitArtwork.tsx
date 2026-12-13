/** Decorative chart-inspired artwork. Nothing here represents market data. */
export function OrbitArtwork() {
  return <svg className="orbit-art" viewBox="0 0 570 340" fill="none" aria-hidden="true" focusable="false">
    <defs>
      <linearGradient id="orbit-line" x1="30" y1="210" x2="560" y2="90" gradientUnits="userSpaceOnUse"><stop stopColor="#6557ff"/><stop offset=".55" stopColor="#4b93ff"/><stop offset="1" stopColor="#7ef8e0"/></linearGradient>
      <radialGradient id="orbit-halo"><stop stopColor="#226bff" stopOpacity=".75"/><stop offset="1" stopColor="#226bff" stopOpacity="0"/></radialGradient>
      <radialGradient id="orbit-core" cx=".37" cy=".27" r=".76"><stop stopColor="#c8fffa"/><stop offset=".29" stopColor="#5cedef"/><stop offset=".64" stopColor="#465cf6"/><stop offset="1" stopColor="#15143f"/></radialGradient>
      <pattern id="orbit-grid" width="29" height="29" patternUnits="userSpaceOnUse"><path d="M29 0H0V29" stroke="#94aaff" strokeOpacity=".14"/></pattern>
      <linearGradient id="orbit-mask-tone" x2="1" y2="1"><stop stopColor="white" stopOpacity=".15"/><stop offset=".7" stopColor="white"/></linearGradient>
      <mask id="orbit-mask"><rect width="570" height="340" fill="url(#orbit-mask-tone)"/></mask>
    </defs>
    <rect x="16" y="14" width="536" height="308" fill="url(#orbit-grid)" mask="url(#orbit-mask)"/>
    <circle cx="333" cy="157" r="149" fill="url(#orbit-halo)"/>
    <g stroke="#9fb7ff" strokeOpacity=".42"><circle cx="333" cy="157" r="67"/><circle cx="333" cy="157" r="93" strokeDasharray="3 6"/><circle cx="333" cy="157" r="119"/><path d="M333 28v257M207 157h252" strokeDasharray="2 8"/></g>
    <ellipse cx="333" cy="157" rx="172" ry="59" transform="rotate(-20 333 157)" stroke="url(#orbit-line)" strokeWidth="1.3"/>
    <ellipse cx="333" cy="157" rx="171" ry="58" transform="rotate(24 333 157)" stroke="#717dff" strokeOpacity=".8"/>
    <circle cx="333" cy="157" r="46" fill="url(#orbit-core)" stroke="#c3f7ff" strokeOpacity=".9"/>
    <path d="M16 261h63l39-31h54l41-39h40l34-25h45l33-21h63l33-40h52l40-33" stroke="url(#orbit-line)" strokeWidth="2.5" strokeLinejoin="round"/>
    <g fill="#9ffff0"><circle cx="118" cy="230" r="3"/><circle cx="213" cy="191" r="3"/><circle cx="365" cy="145" r="3"/><circle cx="461" cy="105" r="4"/><circle cx="512" cy="105" r="3"/></g>
    <g stroke="#91abff" strokeOpacity=".8"><path d="M48 48h27m-14-13v26m438 172h30m-15-15v30M135 98h10m-5-5v10m312 165h13m-6-6v12"/><path d="M35 279v28h28m451-278h27v27"/></g>
  </svg>;
}
