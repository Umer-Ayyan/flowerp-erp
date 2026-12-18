'use client';

import { ReactNode } from 'react';
import { ArrowUpRight, TrendingUp, TrendingDown } from 'lucide-react';
import Link from 'next/link';
import { AnimatedNumber } from './AnimatedNumber';

interface StatCardProps {
  title: string;
  value: number;
  prefix?: string;
  suffix?: string;
  decimals?: number;
  sub?: string;
  icon: ReactNode;
  color: string;       // tailwind bg class e.g. "bg-[#101828]"
  glowColor?: string;  // legacy prop, kept for call-site compatibility
  href?: string;
  trend?: number;      // percentage change
}

export function StatCard({
  title, value, prefix, suffix, decimals, sub, icon, color, href, trend,
}: StatCardProps) {
  const card = (
    <div className="bg-white rounded-xl border border-gray-200 shadow-card p-5 transition-colors hover:border-gray-300">
      <div className="flex items-center justify-between mb-4">
        <div className={`p-2.5 rounded-lg text-white ${color}`}>{icon}</div>
        {trend !== undefined ? (
          <div className={`flex items-center gap-1 text-xs font-semibold px-2 py-1 rounded-full ${
            trend >= 0 ? 'text-emerald-700 bg-emerald-50' : 'text-red-600 bg-red-50'
          }`}>
            {trend >= 0 ? <TrendingUp className="h-3 w-3" /> : <TrendingDown className="h-3 w-3" />}
            {Math.abs(trend)}%
          </div>
        ) : (
          <ArrowUpRight className="h-4 w-4 text-gray-300" />
        )}
      </div>
      <p className="text-2xl font-semibold text-[#101828] tabular-nums">
        <AnimatedNumber value={value} prefix={prefix} suffix={suffix} decimals={decimals || 0} />
      </p>
      <p className="text-sm font-medium text-gray-500 mt-1">{title}</p>
      {sub && <p className="text-xs text-gray-400 mt-0.5">{sub}</p>}
    </div>
  );
  return href ? <Link href={href}>{card}</Link> : card;
}
