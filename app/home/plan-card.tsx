import Link from "next/link";
import type { CatalogItem } from "./catalog";

/**
 * A soft, rounded plan card. A plan with an href is a link marked "Available";
 * a plan still being written says "Coming soon" and can't be tapped.
 */
export function PlanCard({ item, size }: { item: CatalogItem; size: "large" | "small" }) {
  const className = `plan-card plan-card-${size} tint-${item.tint}`;
  const body = (
    <>
      <span className="plan-card-badge">{item.href ? "Available" : "Coming soon"}</span>
      <span className="plan-card-text">
        <span className="plan-card-title">{item.title}</span>
        <span className="plan-card-detail">{item.detail}</span>
      </span>
    </>
  );

  if (item.href) {
    return (
      <Link href={item.href} className={className}>
        {body}
      </Link>
    );
  }
  return (
    <div className={`${className} plan-card-soon`} aria-disabled="true">
      {body}
    </div>
  );
}
