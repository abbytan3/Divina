"use client";

import { firstName } from "../../lib/account/name";
import { useReader } from "../account/reader-store";

/** "Welcome, Abby" at the top of Home, from the name on this device. */
export function HomeGreeting() {
  const reader = useReader();
  if (!reader) return null;
  return <p className="home-greeting">Welcome, {firstName(reader.name)}</p>;
}
