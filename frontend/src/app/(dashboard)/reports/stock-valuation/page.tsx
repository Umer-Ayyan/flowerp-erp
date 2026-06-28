'use client';

import { FileDown } from 'lucide-react';

export default function StockValuationPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-white">Stock Valuation Report</h1>
        <p className="text-gray-400 text-sm mt-1">Current inventory valuation across all warehouses</p>
      </div>

      <div className="bg-white/5 border border-white/10 rounded-xl p-8 flex flex-col items-center justify-center text-center gap-6">
        <div className="bg-white/5 rounded-full p-6">
          <FileDown className="w-12 h-12 text-violet-400" />
        </div>
        <div>
          <h2 className="text-lg font-semibold text-white mb-2">Download Stock Valuation PDF</h2>
          <p className="text-gray-400 text-sm max-w-md">
            The stock valuation report is available as a PDF document. Click the button below to generate and download it.
          </p>
        </div>
        <a
          href="/api/v1/reporting/reports/stock-valuation/pdf"
          target="_blank"
          rel="noopener noreferrer"
          className="flex items-center gap-2 bg-violet-600 hover:bg-violet-700 text-white px-6 py-3 rounded-xl font-semibold transition-colors"
        >
          <FileDown className="w-5 h-5" />
          Download PDF
        </a>
        <p className="text-xs text-gray-500">The report will open in a new tab for download.</p>
      </div>
    </div>
  );
}
