type BrandMarkProps = {
  className?: string;
};

export function BrandMark({ className }: BrandMarkProps) {
  return (
    <img
      className={className}
      src="/traffic-light-warning-sign-icon.webp"
      alt=""
      aria-hidden="true"
      draggable={false}
    />
  );
}
