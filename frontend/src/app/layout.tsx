import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";
import "./globals.css";
import { Providers } from "./providers";
import Script from "next/script";

const inter = Inter({ subsets: ["latin"] });

export const metadata: Metadata = {
  title: {
    default: "FlowERP — Business Management",
    template: "%s | FlowERP",
  },
  description: "All-in-one ERP for SMEs — Sales, Inventory, Finance, HR, CRM, Manufacturing & more",
  keywords: ["ERP", "business management", "inventory", "sales", "accounting", "CRM", "Pakistan"],
  authors: [{ name: "FlowERP" }],
  creator: "FlowERP",
  applicationName: "FlowERP",
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "FlowERP",
  },
  formatDetection: { telephone: false },
  openGraph: {
    type: "website",
    siteName: "FlowERP",
    title: "FlowERP — Business Management",
    description: "All-in-one ERP for SMEs",
  },
};

export const viewport: Viewport = {
  themeColor: "#6366f1",
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        {/* PWA meta tags */}
        <meta name="mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-status-bar-style" content="black-translucent" />
        <meta name="apple-mobile-web-app-title" content="FlowERP" />
        <link rel="apple-touch-icon" href="/icons/icon-192x192.png" />
        <link rel="apple-touch-icon" sizes="152x152" href="/icons/icon-152x152.png" />
        <link rel="apple-touch-icon" sizes="144x144" href="/icons/icon-144x144.png" />
        <meta name="msapplication-TileImage" content="/icons/icon-144x144.png" />
        <meta name="msapplication-TileColor" content="#6366f1" />
      </head>
      <body className={inter.className}>
        <Providers>{children}</Providers>
        {/* Register Service Worker */}
        <Script id="register-sw" strategy="afterInteractive">
          {`
            if ('serviceWorker' in navigator) {
              window.addEventListener('load', function() {
                navigator.serviceWorker.register('/sw.js', { scope: '/' })
                  .then(function(reg) { console.log('[FlowERP] SW registered', reg.scope); })
                  .catch(function(err) { console.log('[FlowERP] SW registration failed', err); });
              });
            }
          `}
        </Script>
      </body>
    </html>
  );
}
