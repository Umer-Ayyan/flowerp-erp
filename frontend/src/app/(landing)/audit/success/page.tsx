'use client';

import { useEffect, useRef } from 'react';
import { motion } from 'framer-motion';
import Link from 'next/link';
import { CheckCircle2, ArrowRight, Calendar, MessageSquare, Zap, Clock } from 'lucide-react';
import { Button } from '@/components/ui/Button';

const NEXT_STEPS = [
  {
    icon: Clock,
    color: 'bg-violet-100 text-violet-600',
    title: 'Confirmation email sent',
    desc: 'Check your inbox — we\'ve sent a confirmation with your request details.',
  },
  {
    icon: Calendar,
    color: 'bg-blue-100 text-blue-600',
    title: 'We review within 24 hours',
    desc: 'Our team will analyse your details and prepare your personalised audit plan.',
  },
  {
    icon: MessageSquare,
    color: 'bg-emerald-100 text-emerald-600',
    title: "We'll be in touch",
    desc: 'Expect a call or WhatsApp from our ERP specialist to schedule your session.',
  },
];

// Confetti particle config
const PARTICLES = Array.from({ length: 48 }, (_, i) => ({
  id: i,
  x: Math.random() * 100,
  delay: Math.random() * 1.2,
  dur: 1.8 + Math.random() * 1.4,
  size: 6 + Math.random() * 8,
  color: ['#7C3AED', '#F97316', '#06B6D4', '#10B981', '#F59E0B', '#EC4899', '#6366F1'][i % 7],
}));

export default function AuditSuccessPage() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  // Simple canvas confetti burst
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;

    const COLORS = ['#7C3AED', '#F97316', '#06B6D4', '#10B981', '#F59E0B', '#EC4899'];
    type Particle = { x: number; y: number; vx: number; vy: number; color: string; size: number; angle: number; spin: number };
    const particles: Particle[] = Array.from({ length: 120 }, () => ({
      x: canvas.width / 2,
      y: canvas.height * 0.38,
      vx: (Math.random() - 0.5) * 14,
      vy: (Math.random() - 1.2) * 12,
      color: COLORS[Math.floor(Math.random() * COLORS.length)],
      size: 5 + Math.random() * 7,
      angle: Math.random() * Math.PI * 2,
      spin: (Math.random() - 0.5) * 0.3,
    }));

    let frame: number;
    let tick = 0;

    function draw() {
      tick++;
      if (tick > 140) { cancelAnimationFrame(frame); return; }

      ctx!.clearRect(0, 0, canvas!.width, canvas!.height);
      for (const p of particles) {
        p.x += p.vx;
        p.y += p.vy;
        p.vy += 0.35; // gravity
        p.vx *= 0.98;
        p.angle += p.spin;

        ctx!.save();
        ctx!.translate(p.x, p.y);
        ctx!.rotate(p.angle);
        ctx!.fillStyle = p.color;
        ctx!.globalAlpha = Math.max(0, 1 - tick / 140);
        ctx!.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2);
        ctx!.restore();
      }
      frame = requestAnimationFrame(draw);
    }

    const t = setTimeout(() => { frame = requestAnimationFrame(draw); }, 300);
    return () => { clearTimeout(t); cancelAnimationFrame(frame); };
  }, []);

  return (
    <main className="min-h-screen bg-gradient-to-br from-violet-950 via-violet-900 to-indigo-950 flex flex-col items-center justify-center px-4 relative overflow-hidden">

      {/* Confetti canvas */}
      <canvas ref={canvasRef} className="absolute inset-0 pointer-events-none z-20" />

      {/* Background blobs */}
      <div className="absolute inset-0 pointer-events-none overflow-hidden">
        <div className="absolute -top-40 -left-40 w-[600px] h-[600px] rounded-full bg-violet-600/20 blur-3xl" />
        <div className="absolute bottom-0 -right-40 w-[500px] h-[500px] rounded-full bg-indigo-500/15 blur-3xl" />
      </div>

      <div className="relative z-10 max-w-2xl w-full">

        {/* Icon */}
        <motion.div
          initial={{ scale: 0, rotate: -15 }}
          animate={{ scale: 1, rotate: 0 }}
          transition={{ type: 'spring', stiffness: 280, damping: 18, delay: 0.1 }}
          className="flex justify-center mb-8"
        >
          <div className="w-24 h-24 rounded-full bg-gradient-to-br from-emerald-400 to-teal-500 flex items-center justify-center shadow-2xl shadow-emerald-500/30">
            <CheckCircle2 className="w-12 h-12 text-white" strokeWidth={1.8} />
          </div>
        </motion.div>

        {/* Card */}
        <motion.div
          initial={{ opacity: 0, y: 32 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, ease: 'easeOut', delay: 0.25 }}
          className="bg-white rounded-3xl shadow-2xl shadow-black/40 overflow-hidden"
        >
          {/* Header */}
          <div className="bg-gradient-to-r from-emerald-500 to-teal-500 px-8 py-6 text-center">
            <h1 className="text-white font-extrabold text-2xl sm:text-3xl">Request Received!</h1>
            <p className="text-emerald-100 text-sm mt-1.5">
              You're one step closer to a more efficient business
            </p>
          </div>

          <div className="px-8 py-8 space-y-8">

            {/* Thank you message */}
            <div className="text-center space-y-2">
              <p className="text-gray-700 leading-relaxed">
                Thank you for requesting your <span className="font-semibold text-violet-700">Free Business Operations Audit</span>.
                Our specialist team has received your details and will be in touch within <strong>24 hours</strong>.
              </p>
            </div>

            {/* Next steps */}
            <div className="space-y-4">
              <h2 className="text-xs font-semibold text-gray-400 uppercase tracking-wider">What happens next</h2>
              {NEXT_STEPS.map(({ icon: Icon, color, title, desc }, i) => (
                <motion.div
                  key={title}
                  initial={{ opacity: 0, x: -16 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: 0.4 + i * 0.1 }}
                  className="flex items-start gap-4"
                >
                  <div className={`w-9 h-9 rounded-xl ${color} flex items-center justify-center shrink-0 mt-0.5`}>
                    <Icon className="w-4.5 h-4.5" />
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-gray-800">{title}</p>
                    <p className="text-sm text-gray-500 mt-0.5">{desc}</p>
                  </div>
                </motion.div>
              ))}
            </div>

            {/* Divider */}
            <div className="border-t border-gray-100" />

            {/* CTA */}
            <div className="flex flex-col sm:flex-row gap-3">
              <Link href="/register" className="flex-1">
                <Button variant="primary" size="lg" icon={<ArrowRight className="w-4 h-4" />} className="w-full">
                  Start Free Trial Now
                </Button>
              </Link>
              <Link href="/" className="flex-1">
                <Button variant="secondary" size="lg" className="w-full">
                  Back to Homepage
                </Button>
              </Link>
            </div>

            {/* FlowERP brand */}
            <div className="text-center">
              <div className="inline-flex items-center gap-2 text-violet-600">
                <Zap className="w-4 h-4" />
                <span className="text-sm font-semibold">FlowERP</span>
              </div>
              <p className="text-xs text-gray-400 mt-1">Pakistan's leading cloud ERP for FMCG & Distribution</p>
            </div>
          </div>
        </motion.div>

      </div>
    </main>
  );
}
