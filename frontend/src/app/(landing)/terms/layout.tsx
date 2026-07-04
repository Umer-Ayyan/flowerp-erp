import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Terms of Service — FlowERP',
  description: 'Terms and conditions for using FlowERP cloud ERP.',
  alternates: { canonical: '/terms' },
};

export default function TermsLayout({ children }: { children: React.ReactNode }) {
  return children;
}
