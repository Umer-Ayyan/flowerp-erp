import { useAuthStore } from "@/store/auth.store";

/**
 * Check if a specific feature is enabled for the current organization.
 * Feature keys come from the Feature Registry on the backend.
 *
 * Usage:
 *   const hasLoyalty = useFeature("loyalty_points");
 */
export function useFeature(featureKey: string): boolean {
  const user = useAuthStore((s) => s.user);
  const enabledFeatures: string[] = (user as any)?.enabled_features ?? [];
  return enabledFeatures.includes(featureKey);
}

/**
 * Return all enabled feature keys for the current org.
 */
export function useEnabledFeatures(): string[] {
  const user = useAuthStore((s) => s.user);
  return (user as any)?.enabled_features ?? [];
}
