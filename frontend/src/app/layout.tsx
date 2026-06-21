import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";
import "./globals.css";
import { Providers } from "./providers";
import Script from "next/script";
import { JsonLd } from "@/components/JsonLd";

const inter = Inter({ subsets: ["latin"] });

export const metadata: Metadata = {
  title: {
    default: "FlowERP — Best ERP Software in Pakistan",
    template: "%s | FlowERP",
  },
  description:
    "FlowERP — Pakistan's cloud ERP. Sales, Inventory, Finance, HR, CRM, Manufacturing, Freight & more. 18 industry presets. 14-day free trial.",
  keywords: [
    // Core ERP
    "ERP software Pakistan", "ERP system Pakistan", "cloud ERP Pakistan",
    "best ERP Pakistan", "ERP software Lahore", "ERP software Karachi",
    "ERP software Faisalabad", "online ERP software",
    // Industry specific
    "textile ERP software Pakistan", "pharmaceutical ERP Pakistan",
    "freight forwarding ERP Pakistan", "manufacturing ERP Pakistan",
    "restaurant POS software Pakistan", "steel industry ERP",
    "indenting software Pakistan", "trading ERP software",
    "real estate ERP Pakistan", "rice mill ERP software",
    "paint industry ERP", "retail ERP Pakistan",
    // Modules
    "inventory management software Pakistan", "HR payroll software Pakistan",
    "accounting software Pakistan", "CRM software Pakistan",
    "sales order management", "purchase order software",
    // Competitor keywords
    "ERP software like Gluon", "Gluon ERP alternative",
    "affordable ERP Pakistan", "SME ERP software Pakistan",
    // English + Urdu intent
    "business management software", "warehouse management Pakistan",
  ],
  authors: [{ name: "FlowERP" }],
  creator: "FlowERP",
  publisher: "FlowERP",
  applicationName: "FlowERP",
  metadataBase: new URL("https://flowerp.suvora.tech"),
  alternates: {
    canonical: "https://flowerp.suvora.tech",
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "FlowERP",
  },
  formatDetection: { telephone: false },
  openGraph: {
    type: "website",
    siteName: "FlowERP",
    title: "FlowERP — Best ERP Software in Pakistan",
    description: "Cloud ERP for Pakistani businesses. 18 industry presets, PKR pricing, free trial. Textile, Pharma, Freight, Indenting & more.",
    url: "https://flowerp.suvora.tech",
    locale: "en_PK",
    images: [
      {
        url: "https://flowerp.suvora.tech/og-image.png",
        width: 1200,
        height: 630,
        alt: "FlowERP — Best ERP Software in Pakistan",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "FlowERP — Best ERP Software in Pakistan",
    description: "Modern cloud ERP for Pakistani SMEs — 18 industries, free trial",
    images: ["https://flowerp.suvora.tech/og-image.png"],
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-image-preview": "large",
      "max-snippet": -1,
    },
  },
  verification: {
    google: "", // Add Google Search Console verification code here
  },
};

export const viewport: Viewport = {
  themeColor: "#7c3aed",
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <JsonLd />
        {/* PWA — manifest */}
        <link rel="manifest" href="/manifest.json" />
        {/* PWA meta tags */}
        <meta name="mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-status-bar-style" content="black-translucent" />
        <meta name="apple-mobile-web-app-title" content="FlowERP" />
        <link rel="apple-touch-icon" href="/icons/icon-192x192.png" />
        <link rel="apple-touch-icon" sizes="192x192" href="/icons/icon-192x192.png" />
        <link rel="apple-touch-icon" sizes="152x152" href="/icons/icon-152x152.png" />
        <link rel="apple-touch-icon" sizes="144x144" href="/icons/icon-144x144.png" />
        <link rel="apple-touch-icon" sizes="128x128" href="/icons/icon-128x128.png" />
        <meta name="msapplication-TileImage" content="/icons/icon-144x144.png" />
        <meta name="msapplication-TileColor" content="#7c3aed" />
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
