'use client';

import { useRef, ReactNode } from 'react';
import { motion, useMotionValue, useSpring, useTransform } from 'framer-motion';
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
  color: string;       // tailwind bg class e.g. "bg-blue-500"
  glowColor: string;   // css color e.g. "#3b82f6"
  href?: string;
  trend?: number;      // percentage change
}

export function StatCard({
  title, value, prefix, suffix, decimals, sub, icon, color, glowColor, href, trend,
}: StatCardProps) {
  const cardRef = useRef<HTMLDivElement>(null);

  // Mouse spotlight tracking
  const mouseX = useMotionValue(0);
  const mouseY = useMotionValue(0);
  const springX = useSpring(mouseX, { stiffness: 150, damping: 20 });
  const springY = useSpring(mouseY, { stiffness: 150, damping: 20 });

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = cardRef.current?.getBoundingClientRect();
    if (!rect) return;
    mouseX.set(e.clientX - rect.left);
    mouseY.set(e.clientY - rect.top);
  };

  const handleMouseLeave = () => {
    mouseX.set(0);
    mouseY.set(0);
  };

  const background = useTransform(
    [springX, springY],
    ([x, y]: number[]) =>
      x === 0 && y === 0
        ? 'radial-gradient(0px circle at 0px 0px, transparent, transparent)'
        : `radial-gradient(180px circle at ${x}px ${y}px, ${glowColor}18, transparent 70%)`
  );

  const Wrapper = href ? Link : 'div';

  return (
    <Wrapper href={href || '#'}>
      <motion.div
        ref={cardRef}
        onMouseMove={handleMouseMove}
        onMouseLeave={handleMouseLeave}
        whileHover={{ y: -2, boxShadow: `0 8px 30px ${glowColor}22` }}
        transition={{ duration: 0.2 }}
        className="relative bg-white rounded-2xl border border-gray-100 p-5 overflow-hidden cursor-pointer"
      >
        {/* Spotlight glow */}
        <motion.div
          className="absolute inset-0 pointer-events-none rounded-2xl"
          style={{ background }}
        />

        {/* Top row */}
        <div className="flex items-center justify-between mb-4">
          <div className={`p-2.5 rounded-xl ${color}`}>
            {icon}
          </div>
          {trend !== undefined && (
            <div className={`flex items-center gap-1 text-xs font-semibold px-2 py-1 rounded-full ${
              trend >= 0 ? 'text-emerald-600 bg-emerald-50' : 'text-red-500 bg-red-50'
            }`}>
              {trend >= 0
                ? <TrendingUp className="h-3 w-3" />
                : <TrendingDown className="h-3 w-3" />
              }
              {Math.abs(trend)}%
            </div>
          )}
          {trend === undefined && (
            <ArrowUpRight className="h-4 w-4 text-gray-300" />
          )}
        </div>

        {/* Value */}
        <p className="text-2xl font-bold text-gray-900 tabular-nums">
          <AnimatedNumber
            value={value}
            prefix={prefix}
            suffix={suffix}
            decimals={decimals || 0}
          />
        </p>

        {/* Title + sub */}
        <p className="text-sm font-medium text-gray-500 mt-1">{title}</p>
        {sub && <p className="text-xs text-gray-400 mt-0.5">{sub}</p>}
      </motion.div>
    </Wrapper>
  );
}
