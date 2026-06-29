'use client';

import { FileDown, Package } from 'lucide-react';
import { PageHeader } from '@/components/ui/PageHeader';

export default function StockValuationPage() {
  return (
    <div>
      <PageHeader
        title="Stock Valuation Report"
        subtitle="Current inventory valuation across all warehouses"
      />

      <div className="bg-white border border-slate-200 rounded-xl p-12 flex flex-col items-center justify-center text-center gap-6 shadow-sm">
        <div className="bg-violet-50 rounded-full p-6">
          <Package className="w-12 h-12 text-violet-500" />
        </div>
        <div>
          <h2 className="text-lg font-semibold text-slate-800 mb-2">Download Stock Valuation PDF</h2>
          <p className="text-slate-400 text-sm max-w-md">
            The stock valuation report is available as a PDF document. Click below to generate and download it.
          </p>
        </div>
        <a
          href="/api/v1/reporting/reports/stock-valuation/pdf"
          target="_blank"
          rel="noopener noreferrer"
          className="flex items-center gap-2 bg-violet-600 hover:bg-violet-700 text-white px-6 py-3 rounded-xl font-semibold transition-colors shadow-sm"
        >
          <FileDown className="w-5 h-5" />
          Download PDF
        </a>
        <p className="text-xs text-slate-400">Report will open in a new tab.</p>
      </div>
    </div>
  );
}
