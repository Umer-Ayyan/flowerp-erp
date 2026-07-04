import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Request Received — FlowERP',
  robots: { index: false, follow: true },
};

export default function AuditSuccessLayout({ children }: { children: React.ReactNode }) {
  return children;
}
