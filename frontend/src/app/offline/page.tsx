"use client";
export default function OfflinePage() {
  return (
    <div className="min-h-screen bg-[#0f1117] flex flex-col items-center justify-center text-center px-6">
      <div className="w-20 h-20 rounded-2xl bg-violet-500/20 border border-violet-500/30 flex items-center justify-center mb-6">
        <svg className="w-10 h-10 text-violet-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5}
            d="M3 15a4 4 0 004 4h9a5 5 0 10-.1-9.999 5.002 5.002 0 10-9.78 2.096A4.001 4.001 0 003 15z" />
        </svg>
      </div>
      <h1 className="text-2xl font-extrabold text-white mb-2">You&apos;re Offline</h1>
      <p className="text-gray-400 text-sm max-w-xs mb-8">
        FlowERP needs an internet connection. Please check your network and try again.
      </p>
      <button onClick={() => window.location.reload()}
        className="px-6 py-3 rounded-xl bg-violet-500 hover:bg-violet-600 text-white text-sm font-semibold transition-all">
        Try Again
      </button>
    </div>
  );
}
