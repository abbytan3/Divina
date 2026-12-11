// What Home lists. Only plans with an href can be opened; the rest say
// "Coming soon". The plan pages themselves live under app/plan/ (task T36).

export type CatalogItem = {
  id: string;
  title: string;
  /** One short line under the title. */
  detail: string;
  /** Where the card goes, or null while the plan is still being written. */
  href: string | null;
  /** Card colour, one of the soft tints in home.css. */
  tint: "clay" | "sage" | "plum" | "sand" | "dusk" | "rose" | "gold" | "moss";
};

export const CHRISTMAS_WEEK_ID = "christmas-week";
export const CHRISTMAS_WEEK_HREF = `/plan/${CHRISTMAS_WEEK_ID}`;

/** The two large packages through the Bible. */
export const PACKAGES: CatalogItem[] = [
  { id: "old-testament", title: "Old Testament", detail: "Law, history, poetry and prophets", href: null, tint: "clay" },
  { id: "new-testament", title: "New Testament", detail: "Gospels, letters and Revelation", href: null, tint: "sage" },
];

/** Plans for the seasons of the Church year: the one that can be done now first, then calendar order. */
export const SEASONAL_PLANS: CatalogItem[] = [
  { id: CHRISTMAS_WEEK_ID, title: "Christmas Week", detail: "7 days", href: CHRISTMAS_WEEK_HREF, tint: "gold" },
  { id: "advent", title: "Advent", detail: "Waiting for the Light", href: null, tint: "plum" },
  { id: "epiphany", title: "Epiphany", detail: "The Light revealed", href: null, tint: "sand" },
  { id: "lent", title: "Lent", detail: "Return to the Lord", href: null, tint: "dusk" },
  { id: "holy-week", title: "Holy Week", detail: "The road to the cross", href: null, tint: "rose" },
  { id: "easter", title: "Easter", detail: "He is risen", href: null, tint: "moss" },
  { id: "pentecost", title: "Pentecost", detail: "The Spirit given", href: null, tint: "clay" },
];
