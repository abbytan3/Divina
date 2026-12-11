"use client";

import Link from "next/link";
import { useProgress } from "../progress/use-progress";
import { CHRISTMAS_WEEK_HREF, CHRISTMAS_WEEK_ID } from "../home/catalog";
import "./plans.css";

/**
 * The plans this reader has started. For now that is Christmas Week, once a
 * day of it is complete on this device. Progress is only read here, never
 * written.
 */
export function PlansList({ christmasWeekDays }: { christmasWeekDays: number }) {
  const progress = useProgress(CHRISTMAS_WEEK_ID);

  // Not read yet (the page is prerendered): keep the space quiet, no flash.
  if (progress === null) return <div className="plans-pending" />;

  const done = Math.min(progress.completed.length, christmasWeekDays);
  if (done === 0) {
    return (
      <section className="plans-empty">
        <h2 className="plans-empty-heading">No plans yet</h2>
        <p>When you begin a plan, it will wait for you here, keeping your place.</p>
        <Link href="/" className="plans-empty-link">
          Explore plans
        </Link>
      </section>
    );
  }

  const finished = done === christmasWeekDays;
  return (
    <ul className="plans-list">
      <li>
        <Link href={CHRISTMAS_WEEK_HREF} className="plans-item tint-gold">
          <span className="plans-item-title">Christmas Week</span>
          <span className="plans-item-detail">
            {finished
              ? `All ${christmasWeekDays} days prayed`
              : `${done} of ${christmasWeekDays} days prayed`}
          </span>
          <span className="plans-meter" aria-hidden="true">
            <span
              className="plans-meter-fill"
              style={{ width: `${(done / christmasWeekDays) * 100}%` }}
            />
          </span>
        </Link>
      </li>
    </ul>
  );
}
