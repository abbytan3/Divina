import { SerwistProvider } from "@serwist/turbopack/react";
import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import "./globals.css";
import { OPENING_SEEN_SCRIPT } from "./opening/opening-seen-script";
import { TEXT_SIZE_SCRIPT } from "./text-size";
import { THEME_COLOR } from "./theme";
import { TabBar } from "./ui/tab-bar";

export const metadata: Metadata = {
  applicationName: "Divina",
  title: "Divina",
  description: "A quiet space for lectio divina.",
  appleWebApp: { capable: true, title: "Divina", statusBarStyle: "default" },
  formatDetection: { telephone: false },
  icons: {
    icon: "/icons/icon-192.png",
    apple: { url: "/icons/apple-touch-icon.png", sizes: "180x180" },
  },
};

export const viewport: Viewport = {
  themeColor: THEME_COLOR,
  // Draw edge to edge; globals.css pads with the safe-area insets.
  viewportFit: "cover",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    // The head scripts may set data-text-size and data-opening-seen before React loads.
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: TEXT_SIZE_SCRIPT }} />
        <script dangerouslySetInnerHTML={{ __html: OPENING_SEEN_SCRIPT }} />
      </head>
      <body>
        <SerwistProvider
          swUrl="/serwist/sw.js"
          disable={process.env.NODE_ENV === "development"}
          // The default reloads the page on reconnect, which would interrupt prayer.
          reloadOnOnline={false}
        >
          {children}
          <TabBar />
        </SerwistProvider>
      </body>
    </html>
  );
}
