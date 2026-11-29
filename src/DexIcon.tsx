// The app's Pokédex icon, drawn in SVG (also exported to public/icon.svg for the home screen).
export function DexIcon({ size = 64 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 512 512" aria-hidden="true">
      <defs>
        <linearGradient id="dx-body" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ff5a4a" />
          <stop offset="1" stopColor="#d91f2c" />
        </linearGradient>
        <radialGradient id="dx-lens" cx="0.38" cy="0.35" r="0.7">
          <stop offset="0" stopColor="#bfefff" />
          <stop offset="0.35" stopColor="#38b6ff" />
          <stop offset="1" stopColor="#0a5fc2" />
        </radialGradient>
        <linearGradient id="dx-screen" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#d7f7e4" />
          <stop offset="1" stopColor="#9ee0bb" />
        </linearGradient>
      </defs>
      <rect width="512" height="512" rx="0" fill="url(#dx-body)" />
      {/* top band with lens + lights */}
      <path d="M0 0H512V150H300L262 196H0Z" fill="#c2111f" opacity="0.55" />
      <path d="M0 196H262L300 150H512" fill="none" stroke="#7a0a14" strokeWidth="10" strokeLinejoin="round" />
      <circle cx="104" cy="98" r="62" fill="#fff" />
      <circle cx="104" cy="98" r="50" fill="url(#dx-lens)" />
      <ellipse cx="88" cy="80" rx="16" ry="11" fill="#fff" opacity="0.8" />
      <circle cx="206" cy="62" r="14" fill="#ff3b3b" stroke="#7a0a14" strokeWidth="5" />
      <circle cx="248" cy="62" r="14" fill="#ffd23f" stroke="#7a0a14" strokeWidth="5" />
      <circle cx="290" cy="62" r="14" fill="#4cd964" stroke="#7a0a14" strokeWidth="5" />
      {/* screen */}
      <rect x="92" y="244" width="328" height="196" rx="26" fill="#f2f2f2" />
      <rect x="116" y="268" width="280" height="148" rx="14" fill="url(#dx-screen)" />
      <rect x="144" y="292" width="200" height="22" rx="11" fill="#2f8f5b" opacity="0.8" />
      <rect x="144" y="331" width="140" height="22" rx="11" fill="#2f8f5b" opacity="0.6" />
      <rect x="144" y="370" width="228" height="22" rx="11" fill="#2f8f5b" opacity="0.8" />
    </svg>
  );
}
