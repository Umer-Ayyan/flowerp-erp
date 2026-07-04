import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Free Business Operations Audit — FlowERP',
  description: 'Get a free expert review of your sales, inventory, finance and operations with a personalized improvement report.',
  alternates: { canonical: '/audit' },
};

export default function AuditLayout({ children }: { children: React.ReactNode }) {
  return children;
}
