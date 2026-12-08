import { SerwistProvider } from "@serwist/turbopack/react";
import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import "./globals.css";
import { TEXT_SIZE_SCRIPT } from "./text-size";
import { THEME_COLOR } from "./theme";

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
    // The head script may change data-text-size before React loads.
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: TEXT_SIZE_SCRIPT }} />
      </head>
      <body>
        <SerwistProvider
          swUrl="/serwist/sw.js"
          disable={process.env.NODE_ENV === "development"}
          // The default reloads the page on reconnect, which would interrupt prayer.
          reloadOnOnline={false}
        >
          {children}
        </SerwistProvider>
      </body>
    </html>
  );
}
