import type { Metadata } from 'next';
import HomePage from './(landing)/home/page';

export const metadata: Metadata = {
  title: 'FlowERP — Best ERP Software in Pakistan | Free 14-Day Trial',
  description:
    "Pakistan's #1 modern cloud ERP. Sales, Inventory, Finance, HR, CRM, Manufacturing, Freight Forwarding, Restaurant POS & Indenting. 18 industry presets. Start free — no credit card.",
  alternates: { canonical: 'https://flowerp.suvora.tech' },
  openGraph: {
    title: 'FlowERP — Best ERP Software in Pakistan',
    description: '18 industry presets. Sales, Inventory, Finance, HR, CRM & more. Free 14-day trial.',
    url: 'https://flowerp.suvora.tech',
    images: [{ url: '/og-image.png', width: 1200, height: 630 }],
  },
};

export default function Page() {
  return <HomePage />;
}
