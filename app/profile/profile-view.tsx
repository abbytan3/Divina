"use client";

import Link from "next/link";
import { useReader } from "../account/reader-store";
import { CHRISTMAS_WEEK_HREF, CHRISTMAS_WEEK_ID } from "../home/catalog";
import { useProgress } from "../progress/use-progress";
import "./profile.css";

/** Who is reading and where they are, read from this device. Progress is only read. */
export function ProfileView({ christmasWeekDays }: { christmasWeekDays: number }) {
  const reader = useReader();
  const progress = useProgress(CHRISTMAS_WEEK_ID);
  if (reader === undefined || progress === null) return <div className="profile-pending" />;

  const firstName = reader?.name.split(/\s+/)[0] ?? "";
  const done = Math.min(progress.completed.length, christmasWeekDays);
  const finished = done === christmasWeekDays;
  const item = (
    <Link href={CHRISTMAS_WEEK_HREF} className="profile-plan">
      <span className="profile-plan-title">Christmas Week</span>
      <span className="profile-plan-detail">
        {finished
          ? `All ${christmasWeekDays} days completed`
          : `${done} of ${christmasWeekDays} days completed`}
      </span>
    </Link>
  );

  return (
    <>
      <section className="profile-section" aria-labelledby="profile-name">
        <h2 id="profile-name" className="profile-heading">First name</h2>
        <p>{firstName || "Not set"}</p>
      </section>
      <section className="profile-section" aria-labelledby="profile-progress">
        <h2 id="profile-progress" className="profile-heading">Plans in progress</h2>
        {done > 0 && !finished ? item : <p className="profile-empty">None right now.</p>}
      </section>
      <section className="profile-section" aria-labelledby="profile-completed">
        <h2 id="profile-completed" className="profile-heading">Completed plans</h2>
        {finished ? item : <p className="profile-empty">None yet.</p>}
      </section>
    </>
  );
}
