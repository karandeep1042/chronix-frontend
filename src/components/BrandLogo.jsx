export function BrandMark({ size = 32, className = '' }) {
  return (
    <img
      className={`brand-logo-mark ${className}`.trim()}
      src="/chronix-mark.svg"
      width={size}
      height={size}
      alt=""
      aria-hidden="true"
    />
  );
}

export default function BrandLogo({ size = 32, className = '' }) {
  return (
    <span className={`brand-logo ${className}`.trim()}>
      <BrandMark size={size} />
      <span className="brand-wordmark">Chronix</span>
    </span>
  );
}
