import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Support & Help Center | FlowERP',
  description: 'Get help with FlowERP: FAQs, contact options, and support for Pakistan\'s cloud ERP.',
  alternates: { canonical: '/support' },
};

export default function SupportLayout({ children }: { children: React.ReactNode }) {
  return children;
}
