import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Customer Portal | FlowERP",
  description: "View your invoices, orders, and payments",
};

export default function PortalRootLayout({ children }: { children: React.ReactNode }) {
  return children;
}
