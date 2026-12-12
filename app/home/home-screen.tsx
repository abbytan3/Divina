import Link from "next/link";
import { TopBar } from "../ui/top-bar";
import { PACKAGES, SEASONAL_PLANS } from "./catalog";
import { HomeGreeting } from "./home-greeting";
import { PlanCard } from "./plan-card";
import { ScrollRow } from "./scroll-row";
import "./home.css";

/** Home: the library of plans. */
export function HomeScreen() {
  return (
    <main className="page">
      <TopBar title="Home" />
      <HomeGreeting />

      <section className="home-intro" aria-labelledby="explore-heading">
        <h2 id="explore-heading" className="home-heading">
          Explore plans
        </h2>
        <p className="home-subheading">Lectio Divina devotionals through the Bible</p>
        <ul className="package-grid">
          {PACKAGES.map((item) => (
            <li key={item.id}>
              <PlanCard item={item} size="large" />
            </li>
          ))}
        </ul>
      </section>

      <section className="home-section" aria-labelledby="seasonal-heading">
        <h2 id="seasonal-heading" className="home-section-heading">
          Seasonal plans
        </h2>
        <ScrollRow>
          <ul className="plan-row">
            {SEASONAL_PLANS.map((item) => (
              <li key={item.id}>
                <PlanCard item={item} size="small" />
              </li>
            ))}
          </ul>
        </ScrollRow>
      </section>

      {/* TEMPORARY: T40 phase 2 removes this link and app/reminders/page.tsx */}
      <div className="home-section">
        <Link href="/reminders">Reminders (test)</Link>
      </div>
    </main>
  );
}
