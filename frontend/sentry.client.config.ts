import * as Sentry from "@sentry/nextjs";

Sentry.init({
  dsn: process.env.NEXT_PUBLIC_SENTRY_DSN,

  // Kitne errors capture karein (1.0 = 100%)
  tracesSampleRate: 1.0,

  // Production mein hi on rakho
  enabled: process.env.NODE_ENV === "production",

  // User ko error dialog dikhao
  integrations: [
    Sentry.replayIntegration({
      maskAllText: false,
      blockAllMedia: false,
    }),
  ],

  // 10% sessions record karo (replay feature)
  replaysSessionSampleRate: 0.1,
  // Crash hone pe 100% record karo
  replaysOnErrorSampleRate: 1.0,
});
