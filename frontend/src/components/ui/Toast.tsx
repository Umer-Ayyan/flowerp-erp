'use client';

import toast, { Toast, Toaster, resolveValue } from 'react-hot-toast';
import { CheckCircle, XCircle, AlertCircle, Info, X } from 'lucide-react';

const styles = {
  success: {
    bg: 'bg-white',
    border: 'border-l-4 border-l-emerald-500',
    icon: <CheckCircle className="h-5 w-5 text-emerald-500 shrink-0" />,
    title: 'text-emerald-700',
    bar: 'bg-emerald-500',
  },
  error: {
    bg: 'bg-white',
    border: 'border-l-4 border-l-red-500',
    icon: <XCircle className="h-5 w-5 text-red-500 shrink-0" />,
    title: 'text-red-700',
    bar: 'bg-red-500',
  },
  loading: {
    bg: 'bg-white',
    border: 'border-l-4 border-l-[#101828]',
    icon: (
      <svg className="h-5 w-5 text-[#101828] animate-spin shrink-0" fill="none" viewBox="0 0 24 24">
        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
      </svg>
    ),
    title: 'text-[#101828]',
    bar: 'bg-[#FF5A00]',
  },
  blank: {
    bg: 'bg-white',
    border: 'border-l-4 border-l-gray-400',
    icon: <Info className="h-5 w-5 text-gray-400 shrink-0" />,
    title: 'text-gray-700',
    bar: 'bg-gray-400',
  },
};

function CustomToast({ t }: { t: Toast }) {
  const type = t.type === 'success' ? 'success'
    : t.type === 'error' ? 'error'
    : t.type === 'loading' ? 'loading'
    : 'blank';

  const style = styles[type];
  const message = resolveValue(t.message, t);

  return (
    <div
      className={`
        relative flex items-start gap-3 min-w-[280px] max-w-sm
        ${style.bg} ${style.border}
        rounded-lg shadow-lg ring-1 ring-gray-200 p-4 pr-8
        transition-all duration-300
        ${t.visible ? 'animate-toast-in' : 'animate-toast-out'}
      `}
    >
      {/* Icon */}
      <div className="mt-0.5">{style.icon}</div>

      {/* Message */}
      <div className="flex-1 min-w-0">
        <p className={`text-sm font-semibold ${style.title}`}>
          {type === 'success' ? 'Done!' : type === 'error' ? 'Error' : type === 'loading' ? 'Loading...' : 'Info'}
        </p>
        <p className="text-xs text-gray-500 mt-0.5 leading-relaxed">{String(message)}</p>
      </div>

      {/* Close button */}
      {type !== 'loading' && (
        <button
          onClick={() => toast.dismiss(t.id)}
          className="absolute top-3 right-3 text-gray-300 hover:text-gray-500 transition-colors"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      )}

      {/* Progress bar */}
      {type !== 'loading' && (
        <div className="absolute bottom-0 left-0 right-0 h-0.5 rounded-b-xl overflow-hidden bg-gray-100">
          <div
            className={`h-full ${style.bar} origin-left`}
            style={{
              animation: `toast-progress ${t.duration || 4000}ms linear forwards`,
            }}
          />
        </div>
      )}
    </div>
  );
}

export function CustomToaster() {
  return (
    <Toaster
      position="top-right"
      gutter={10}
      toastOptions={{ duration: 4000 }}
    >
      {(t) => <CustomToast t={t} />}
    </Toaster>
  );
}
