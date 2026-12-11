import { SerwistProvider } from "@serwist/turbopack/react";
import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import "./globals.css";
import { OPENING_SCRIPT } from "./opening/opening-script";
import { TEXT_SIZE_SCRIPT } from "./text-size";
import { THEME_COLOR, THEME_COLOR_DARK } from "./theme";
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
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: THEME_COLOR },
    { media: "(prefers-color-scheme: dark)", color: THEME_COLOR_DARK },
  ],
  // Draw edge to edge; globals.css pads with the safe-area insets.
  viewportFit: "cover",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    // The head scripts may set data-text-size and data-opening before React loads.
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: TEXT_SIZE_SCRIPT }} />
        <script dangerouslySetInnerHTML={{ __html: OPENING_SCRIPT }} />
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
