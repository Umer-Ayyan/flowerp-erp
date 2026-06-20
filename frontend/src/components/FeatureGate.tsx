"use client";

import { useFeature } from "@/hooks/useFeature";
import { ReactNode } from "react";

interface FeatureGateProps {
  /** Feature key from the Feature Registry (e.g. "loyalty_points") */
  feature: string;
  /** Content to render when the feature IS enabled */
  children: ReactNode;
  /** Optional content to render when the feature is NOT enabled */
  fallback?: ReactNode;
}

/**
 * Conditionally render children based on whether a feature is enabled for the org.
 *
 * Usage:
 *   <FeatureGate feature="loyalty_points">
 *     <LoyaltyWidget />
 *   </FeatureGate>
 *
 *   <FeatureGate feature="multi_currency" fallback={<p>Upgrade to enable this.</p>}>
 *     <CurrencySelector />
 *   </FeatureGate>
 */
export function FeatureGate({ feature, children, fallback = null }: FeatureGateProps) {
  const enabled = useFeature(feature);
  return enabled ? <>{children}</> : <>{fallback}</>;
}
