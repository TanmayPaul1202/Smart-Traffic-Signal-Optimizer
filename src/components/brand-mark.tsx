type BrandMarkProps = {
  className?: string;
};

export function BrandMark({ className }: BrandMarkProps) {
  return (
    <svg
      className={className}
      viewBox="0 0 40 40"
      fill="none"
      aria-hidden="true"
      focusable="false"
    >
      <path d="M20 5v30M5 20h30" stroke="currentColor" strokeWidth="5" strokeLinecap="round" />
      <path d="M20 7v7m0 12v7M7 20h7m12 0h7" stroke="white" strokeOpacity=".68" strokeWidth="1.2" strokeDasharray="2 2" strokeLinecap="round" />
      <circle cx="20" cy="20" r="3" fill="white" />
      <rect x="25" y="4" width="11" height="23" rx="5.5" fill="white" />
      <circle cx="30.5" cy="10" r="2.1" fill="#F05262" />
      <circle cx="30.5" cy="15.5" r="2.1" fill="#F4B942" />
      <circle cx="30.5" cy="21" r="2.1" fill="#20B886" />
    </svg>
  );
}
