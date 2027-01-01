import { useId } from "react";

export function PulsarMark({ size = 42 }: { size?: number }) {
  return <span className="pulsar-brand-mark" style={{ width: size, height: size }} aria-hidden="true"><img src="/icon.svg" alt="" /></span>;
}

export function HeroStars() {
  return (
    <div className="cosmic-hero-stars" aria-hidden="true">
      {Array.from({ length: 54 }, (_, i) => {
        const x = 33 + ((i * 73 + 19) % 661) / 10;
        const y = 4 + ((i * 47 + 11) % 911) / 10;
        return <i key={i} className={i % 9 === 0 ? "hero-star hero-star-bright" : "hero-star"}
          style={{ left: `${x}%`, top: `${y}%`, animationDelay: `${-(i % 11) * .37}s`, animationDuration: `${2.4 + (i % 5) * .55}s` }} />;
      })}
    </div>
  );
}

/** Original vector illustration for the dashboard, with independently moving orbits. */
export function PulsarIllustration() {
  const id = useId().replace(/:/g, "");
  return (
    <svg className="pulsar-illustration" viewBox="0 0 260 220" fill="none" aria-hidden="true">
      <defs>
        <radialGradient id={`${id}-halo`}>
          <stop stopColor="#9d7bff" stopOpacity=".48" /><stop offset=".48" stopColor="#6335c9" stopOpacity=".22" /><stop offset="1" stopColor="#6335c9" stopOpacity="0" />
        </radialGradient>
        <radialGradient id={`${id}-planet`} cx=".32" cy=".25" r=".8">
          <stop stopColor="#e3faff" /><stop offset=".19" stopColor="#86dcff" /><stop offset=".43" stopColor="#9874ff" /><stop offset=".75" stopColor="#5831aa" /><stop offset="1" stopColor="#201042" />
        </radialGradient>
        <linearGradient id={`${id}-orbit`} x1="0" y1="0" x2="1" y2="1">
          <stop stopColor="#67e8f9" stopOpacity=".15" /><stop offset=".48" stopColor="#c4b5fd" /><stop offset="1" stopColor="#f0abfc" stopOpacity=".25" />
        </linearGradient>
        <clipPath id={`${id}-clip`}><circle cx="130" cy="109" r="49" /></clipPath>
      </defs>
      <circle cx="130" cy="109" r="105" fill={`url(#${id}-halo)`} />
      <g className="pulsar-orbit-back" stroke={`url(#${id}-orbit)`}>
        <circle cx="130" cy="109" r="88" strokeOpacity=".42" strokeDasharray="2 7" />
        <circle cx="130" cy="109" r="72" strokeOpacity=".28" />
        <circle cx="130" cy="21" r="3" fill="#8ce9ff" stroke="none" />
        <circle cx="218" cy="109" r="3.5" fill="#d8b4fe" stroke="none" />
      </g>
      <ellipse cx="130" cy="109" rx="104" ry="30" transform="rotate(-24 130 109)" stroke={`url(#${id}-orbit)`} strokeWidth="2" />
      <circle cx="130" cy="109" r="49" fill={`url(#${id}-planet)`} />
      <g clipPath={`url(#${id}-clip)`} stroke="#e4d8ff" strokeOpacity=".24" strokeWidth="1.2">
        <path d="M69 94 Q118 116 185 78 M72 105 Q123 130 190 90 M72 119 Q133 140 188 104 M78 133 Q137 151 185 120" />
      </g>
      <path d="M34 146 C55 158 118 145 174 121 C211 105 235 87 225 78" stroke={`url(#${id}-orbit)`} strokeWidth="3" strokeLinecap="round" />
      <g className="pulsar-sparkle" fill="#d6f8ff">
        <path d="M37 49l2 7 7 2-7 2-2 7-2-7-7-2 7-2Z" />
        <path d="M220 151l1.5 5 5 1.5-5 1.5-1.5 5-1.5-5-5-1.5 5-1.5Z" />
      </g>
    </svg>
  );
}
