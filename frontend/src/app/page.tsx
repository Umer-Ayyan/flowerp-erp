import type { Metadata } from 'next';
import HomePage from './(landing)/home/page';

export const metadata: Metadata = {
  title: 'FlowERP: Cloud ERP Software in Pakistan | Free 14-Day Trial',
  description:
    "Pakistan's modern cloud ERP for Sales, Inventory, Finance, HR, CRM, Manufacturing, Freight Forwarding, Restaurant POS, and Indenting. 18 industry presets. Start free with no credit card.",
  alternates: { canonical: 'https://flowerp.codelabs.space' },
  openGraph: {
    title: 'FlowERP: Cloud ERP Software in Pakistan',
    description: '18 industry presets for Sales, Inventory, Finance, HR, CRM, and more. Free 14-day trial.',
    url: 'https://flowerp.codelabs.space',
    images: [{ url: '/og-image.png', width: 1200, height: 630 }],
  },
};

export default function Page() {
  return <HomePage />;
}
