import Link from "next/link";
import { Sprout } from "lucide-react";

interface BrandLogoProps {
  href?: string;
  inverted?: boolean;
  showTagline?: boolean;
}

export function BrandLogo({
  href = "/",
  inverted = false,
  showTagline = false,
}: BrandLogoProps) {
  return (
    <Link
      href={href}
      className="inline-flex items-center gap-2.5 rounded-lg py-1 focus-visible:outline-2"
    >
      <span
        className={
          inverted
            ? "flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-white/15 text-gold"
            : "flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-forest text-white"
        }
        aria-hidden="true"
      >
        <Sprout className="h-5 w-5" />
      </span>
      <span className="flex flex-col leading-tight">
        <span
          className={
            inverted
              ? "text-base font-bold tracking-tight text-white"
              : "text-base font-bold tracking-tight text-charcoal"
          }
        >
          AgriProfit AI
        </span>
        {showTagline ? (
          <span
            className={
              inverted
                ? "text-xs font-medium text-white/80"
                : "text-xs font-medium text-primary"
            }
          >
            Sell Smarter. Earn Better.
          </span>
        ) : null}
      </span>
    </Link>
  );
}
