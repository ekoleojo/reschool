export function BrandLogo({ compact = false }: { compact?: boolean }) {
  return (
    <span className="brand-link-inner">
      <svg
        width={compact ? 30 : 36}
        height={compact ? 30 : 36}
        viewBox="0 0 64 64"
        fill="none"
        aria-hidden="true"
        style={{ flexShrink: 0, display: "block" }}
      >
        <rect width="64" height="64" rx="15" fill="#153B5E" />
        <rect
          x="3"
          y="3"
          width="58"
          height="58"
          rx="12.5"
          stroke="#FFFFFF"
          strokeOpacity="0.15"
          strokeWidth="1.5"
        />
        <path
          d="M18 47V17H33.5C40.4 17 45.2 21.3 45.2 27.6C45.2 33.1 41.4 37.1 35.6 37.9L45.8 47H37.8L28.7 38.2H24.6V47H18ZM24.6 32.5H32.8C36.3 32.5 38.6 30.6 38.6 27.6C38.6 24.6 36.3 22.8 32.8 22.8H24.6V32.5Z"
          fill="#F7F6F2"
        />
        <circle cx="48.5" cy="16.5" r="5" fill="#157355" stroke="#153B5E" strokeWidth="2" />
      </svg>
      <span>
        <span className="brand-title">
          Re<span style={{ color: "var(--brand-navy)" }}>School</span>
          <span className="brand-tld">.uk</span>
        </span>
        <span className="brand-sub">Research &amp; Review England Schools</span>
      </span>
    </span>
  );
}
