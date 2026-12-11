import type { Metadata } from "next";
import type { ReactNode } from "react";
import "./bible.css";

export const metadata: Metadata = {
  title: "Bible · Divina",
  description: "Read the Bible one chapter at a time.",
};

export default function BibleLayout({ children }: { children: ReactNode }) {
  return <div className="bible">{children}</div>;
}
