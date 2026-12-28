export function BrandMark({ compact = false }) {
  return (
    <div className="flex items-center">
      <img
        src="/printoo-logo-transparent.png"
        alt="Printoo — Scan. Upload. Print Securely."
        className={compact ? 'h-9 w-[64px] max-w-[64px] object-contain' : 'h-10 w-auto max-w-[190px] object-contain'}
      />
    </div>
  );
}
