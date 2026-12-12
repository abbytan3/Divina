"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { useSettings } from "../../lib/settings/use-settings";
import { withTranslation } from "../bible/translation";
import { UserMenu } from "./user-menu";
import "./tab-bar.css";

type Tab = { href: string; label: string; icon: ReactNode; current: (path: string) => boolean };

const TABS: Tab[] = [
  {
    href: "/",
    label: "Home",
    current: (path) => path === "/",
    icon: (
      <path d="M4 11.5 12 5l8 6.5V19a1 1 0 0 1-1 1h-4.5v-5.5h-5V20H5a1 1 0 0 1-1-1z" />
    ),
  },
  {
    href: "/plans",
    label: "Plans",
    current: (path) => path === "/plans" || path.startsWith("/plan/"),
    icon: (
      <>
        <rect x="5" y="4" width="14" height="16" rx="2" />
        <path d="M9 9h6M9 13h6M9 17h3" />
      </>
    ),
  },
  {
    href: "/bible",
    label: "Bible",
    current: (path) => path === "/bible" || path.startsWith("/bible/"),
    icon: (
      <path d="M12 6.5C10.5 5.3 8 5 4.5 5v13c3.5 0 6 .3 7.5 1.5 1.5-1.2 4-1.5 7.5-1.5V5C16 5 13.5 5.3 12 6.5zm0 0v13" />
    ),
  },
];

// The day reader (/plan/<plan>/day/<day>) has the whole screen to itself.
const DAY_READER = /^\/plan\/[^/]+\/day\//;

/**
 * The bottom tab bar: Home, Plans and Bible. Rendered once in the layout and
 * fixed above the home indicator; a spacer keeps page content clear of it.
 * tab-bar.css also hides it while the name screen or a prompt is showing.
 */
export function TabBar() {
  const path = usePathname() ?? "/";
  const { translation } = useSettings();
  if (DAY_READER.test(path)) return null;

  return (
    <>
      <div className="tab-bar-spacer" aria-hidden="true" />
      <nav className="tab-bar" aria-label="Main">
        <UserMenu />
        {TABS.map((tab) => {
          const current = tab.current(path);
          return (
            <Link
              key={tab.href}
              // The Bible tab opens in the reader's default translation.
              href={tab.href === "/bible" ? withTranslation(tab.href, translation) : tab.href}
              className="tab"
              aria-current={current ? "page" : undefined}
            >
              <svg
                className="tab-icon"
                viewBox="0 0 24 24"
                aria-hidden="true"
                fill="none"
                stroke="currentColor"
                strokeWidth={current ? 2 : 1.5}
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                {tab.icon}
              </svg>
              <span className="tab-label">{tab.label}</span>
            </Link>
          );
        })}
      </nav>
    </>
  );
}
