import type { Metadata } from 'next';

// /home renders the same content as / — declare it as an alternate of the root
export const metadata: Metadata = {
  alternates: { canonical: 'https://flowerp.codelabs.space' },
};

export default function HomeLayout({ children }: { children: React.ReactNode }) {
  return children;
}
