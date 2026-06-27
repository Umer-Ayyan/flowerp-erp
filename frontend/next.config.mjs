import { withSentryConfig } from "@sentry/nextjs";

const nextConfig = {
  images: {
    remotePatterns: [
      { protocol: "https", hostname: "**" },
    ],
  },
  experimental: {
    optimizePackageImports: ["lucide-react", "recharts"],
  },
  // Type-checking and linting run as dedicated CI steps (frontend-lint job).
  // Repeating them inside `next build` OOMs the GitHub Actions runner and
  // doubles wall-clock time. Errors are still caught — just upstream.
  typescript: { ignoreBuildErrors: true },
  eslint: { ignoreDuringBuilds: true },
};

export default withSentryConfig(nextConfig, {
  // Sentry organization aur project (dashboard se milega)
  org: process.env.SENTRY_ORG,
  project: process.env.SENTRY_PROJECT,

  // Source maps upload karo taake exact line numbers milein
  silent: true,
  widenClientFileUpload: true,
  hideSourceMaps: true,
  disableLogger: true,
});
