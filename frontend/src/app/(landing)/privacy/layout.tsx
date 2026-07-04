import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Privacy Policy — FlowERP',
  description: 'How FlowERP collects, uses and protects your business data.',
  alternates: { canonical: '/privacy' },
};

export default function PrivacyLayout({ children }: { children: React.ReactNode }) {
  return children;
}
