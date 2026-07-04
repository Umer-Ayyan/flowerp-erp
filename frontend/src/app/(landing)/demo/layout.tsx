import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Watch Demo — FlowERP',
  description: 'See FlowERP in action — sales, inventory, finance, HR and more in one cloud ERP built for Pakistani businesses.',
  alternates: { canonical: '/demo' },
};

export default function DemoLayout({ children }: { children: React.ReactNode }) {
  return children;
}
