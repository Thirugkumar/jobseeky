import { CREATOR_NAME, PORTFOLIO_URL } from "@/lib/site";

/** "Built by" credit with the creator's portfolio link. */
export function Credit({ className = "" }: { className?: string }) {
  return (
    <p className={`text-center text-xs text-ink-2 ${className}`}>
      JobSeeky · Built by{" "}
      <a href={PORTFOLIO_URL} target="_blank" rel="noopener" className="font-medium text-primary-ink hover:underline">
        {CREATOR_NAME}
      </a>{" "}
      ·{" "}
      <a href={PORTFOLIO_URL} target="_blank" rel="noopener" className="hover:text-ink hover:underline">
        Portfolio ↗
      </a>
    </p>
  );
}
