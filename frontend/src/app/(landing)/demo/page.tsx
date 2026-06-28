'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { motion } from 'framer-motion';
import { Layers, CheckCircle, Loader2 } from 'lucide-react';
import axios from 'axios';
import { useAuthStore } from '@/store/auth.store';

const STEPS = [
  'Creating your sandbox organization…',
  'Seeding products & inventory…',
  'Adding customers & vendors…',
  'Setting up warehouse stock…',
  'Preparing your dashboard…',
];

const BASE_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000/api/v1';
// Health endpoint is one level up: /api/v1 → /health
const HEALTH_URL = BASE_URL.replace(/\/api\/v1\/?$/, '/health');

/** Poll /health until it responds OK, up to maxMs milliseconds. */
async function waitForServer(maxMs = 150_000): Promise<boolean> {
  const deadline = Date.now() + maxMs;
  while (Date.now() < deadline) {
    try {
      await axios.get(HEALTH_URL, { timeout: 5_000 });
      return true;
    } catch {
      await new Promise((r) => setTimeout(r, 4_000));
    }
  }
  return false;
}

export default function DemoPage() {
  const router = useRouter();
  const { setAuth } = useAuthStore();
  const [step, setStep] = useState(0);
  const [error, setError] = useState('');
  const [warmingUp, setWarmingUp] = useState(false);

  useEffect(() => {
    let i = 0;
    // Ticker advances steps visually. It does NOT stop at the last step —
    // only the API response (or error) clears it.
    const ticker = setInterval(() => {
      i++;
      if (i < STEPS.length) setStep(i);
    }, 700);

    const run = async () => {
      try {
        const res = await axios.post(`${BASE_URL}/auth/demo`, {}, { timeout: 60_000 });
        const { access_token, org_slug } = res.data;

        const me = await axios.get(`${BASE_URL}/auth/me`, {
          headers: { Authorization: `Bearer ${access_token}` },
        });

        setAuth(me.data, access_token, org_slug);
        clearInterval(ticker);
        setStep(STEPS.length);
        setTimeout(() => router.replace('/dashboard'), 800);
      } catch (firstErr: any) {
        if (firstErr?.response) {
          // Server responded with an error (4xx/5xx) — no point retrying
          clearInterval(ticker);
          const msg =
            firstErr.response.data?.detail ||
            firstErr.message ||
            'Failed to start demo. Please try again.';
          setError(typeof msg === 'string' ? msg : JSON.stringify(msg));
          return;
        }

        // No response = server cold-starting. Poll health until it's up.
        setWarmingUp(true);
        const alive = await waitForServer(90_000);
        setWarmingUp(false);

        if (!alive) {
          clearInterval(ticker);
          setError('Server took too long to start. Please try again in a minute.');
          return;
        }

        // Server is up — retry the demo request once
        try {
          const res = await axios.post(`${BASE_URL}/auth/demo`, {}, { timeout: 60_000 });
          const { access_token, org_slug } = res.data;

          const me = await axios.get(`${BASE_URL}/auth/me`, {
            headers: { Authorization: `Bearer ${access_token}` },
          });

          setAuth(me.data, access_token, org_slug);
          clearInterval(ticker);
          setStep(STEPS.length);
          setTimeout(() => router.replace('/dashboard'), 800);
        } catch (retryErr: any) {
          clearInterval(ticker);
          const msg =
            retryErr?.response?.data?.detail ||
            retryErr?.message ||
            'Failed to start demo. Please try again.';
          setError(typeof msg === 'string' ? msg : JSON.stringify(msg));
        }
      }
    };

    run();
    return () => clearInterval(ticker);
  }, []);

  return (
    <div className="min-h-screen bg-[#060612] flex items-center justify-center px-4">
      {/* Background */}
      <div className="absolute inset-0 bg-[linear-gradient(rgba(124,58,237,0.03)_1px,transparent_1px),linear-gradient(90deg,rgba(124,58,237,0.03)_1px,transparent_1px)] bg-[size:60px_60px]" />
      <motion.div
        className="absolute w-[500px] h-[500px] bg-violet-600 rounded-full blur-3xl opacity-10 pointer-events-none"
        animate={{ scale: [1, 1.1, 1] }} transition={{ duration: 4, repeat: Infinity }}
      />

      <div className="relative text-center max-w-md mx-auto">
        {/* Logo */}
        <motion.div
          initial={{ scale: 0 }} animate={{ scale: 1 }}
          transition={{ type: 'spring', stiffness: 400, damping: 20 }}
          className="w-16 h-16 rounded-2xl bg-gradient-to-br from-violet-500 to-purple-700 flex items-center justify-center mx-auto mb-6 shadow-2xl shadow-violet-500/30"
        >
          <Layers className="w-8 h-8 text-white" />
        </motion.div>

        <h1 className="text-3xl font-extrabold text-white mb-2">
          Setting Up Your Demo
        </h1>
        <p className="text-gray-400 text-sm mb-10">
          We&apos;re creating a fully-seeded sandbox with real FMCG data — just for you.
        </p>

        {error ? (
          <div className="bg-red-500/10 border border-red-500/30 rounded-2xl p-5 text-red-400 text-sm">
            {error}
            <button
              onClick={() => { setError(''); setStep(0); window.location.reload(); }}
              className="block mt-3 mx-auto text-xs text-red-300 underline"
            >
              Try Again
            </button>
          </div>
        ) : (
          <>
            <div className="space-y-3 text-left mb-8">
              {STEPS.map((s, i) => (
                <motion.div
                  key={s}
                  initial={{ opacity: 0, x: -16 }}
                  animate={{ opacity: i <= step ? 1 : 0.25, x: 0 }}
                  transition={{ delay: i * 0.1 }}
                  className="flex items-center gap-3"
                >
                  {i < step || step === STEPS.length ? (
                    <CheckCircle className="w-5 h-5 text-violet-400 shrink-0" />
                  ) : i === step ? (
                    <Loader2 className="w-5 h-5 text-violet-400 shrink-0 animate-spin" />
                  ) : (
                    <div className="w-5 h-5 rounded-full border border-white/15 shrink-0" />
                  )}
                  <span className={`text-sm ${i <= step ? 'text-gray-200' : 'text-gray-600'}`}>{s}</span>
                </motion.div>
              ))}
            </div>

            {warmingUp && (
              <motion.p
                initial={{ opacity: 0 }} animate={{ opacity: 1 }}
                className="text-yellow-400/80 text-xs mb-4"
              >
                Server is waking up, please wait…
              </motion.p>
            )}

            {/* Progress bar */}
            <div className="w-full bg-white/5 rounded-full h-1.5 overflow-hidden">
              <motion.div
                className="h-full bg-gradient-to-r from-violet-600 to-purple-500 rounded-full"
                animate={{ width: `${Math.min(100, (step / STEPS.length) * 100)}%` }}
                transition={{ duration: 0.5 }}
              />
            </div>

            {step === STEPS.length && (
              <motion.p
                initial={{ opacity: 0 }} animate={{ opacity: 1 }}
                className="text-violet-400 text-sm font-semibold mt-5"
              >
                ✓ Ready! Redirecting to dashboard…
              </motion.p>
            )}

            <p className="text-gray-600 text-xs mt-8">
              Your demo data is isolated and automatically removed after the session.
              No account required.
            </p>
          </>
        )}
      </div>
    </div>
  );
}
