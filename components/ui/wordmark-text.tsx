// The name at interface sizes (under 160 px wide). Larger settings use the
// display tracking of the opening and the footer.
export function WordmarkText({ className = "" }: { className?: string }) {
  return (
    <span className={`rv-wordmark-text ${className}`}>
      ra<span className="rv-wordmark-text__point">w.</span>vives
    </span>
  );
}
