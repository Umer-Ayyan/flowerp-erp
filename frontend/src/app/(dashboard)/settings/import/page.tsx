'use client';

import { useState, useRef, useCallback } from 'react';
import { Upload, Download, FileText, CheckCircle, XCircle, AlertCircle } from 'lucide-react';
import { api } from '@/lib/api';
import { PageHeader } from '@/components/ui/PageHeader';
import { Button } from '@/components/ui/Button';

type ImportType = 'products' | 'customers' | 'suppliers' | 'employees' | 'accounts';

interface ImportResult {
  imported: number;
  skipped: number;
  errors: string[];
}

const TABS: { key: ImportType; label: string }[] = [
  { key: 'products', label: 'Products' },
  { key: 'customers', label: 'Customers' },
  { key: 'suppliers', label: 'Suppliers' },
  { key: 'employees', label: 'Employees' },
  { key: 'accounts', label: 'Chart of Accounts' },
];

const TEMPLATES: Record<ImportType, { headers: string[]; example: string[] }> = {
  products: {
    headers: ['name', 'sku', 'category', 'unit', 'cost_price', 'sale_price', 'stock_qty'],
    example: ['Product A', 'SKU001', 'Electronics', 'pcs', '100', '150', '50'],
  },
  customers: {
    headers: ['name', 'phone', 'email', 'address', 'credit_limit'],
    example: ['John Doe', '+92-300-1234567', 'john@example.com', '123 Main St', '50000'],
  },
  suppliers: {
    headers: ['name', 'phone', 'email', 'address', 'payment_terms'],
    example: ['ABC Supplier', '+92-21-1234567', 'abc@supplier.com', 'Industrial Area', 'Net 30'],
  },
  employees: {
    headers: ['name', 'employee_id', 'department', 'designation', 'salary', 'join_date'],
    example: ['Jane Smith', 'EMP001', 'Sales', 'Manager', '80000', '2024-01-01'],
  },
  accounts: {
    headers: ['code', 'name', 'type', 'parent_code'],
    example: ['1001', 'Cash', 'Asset', '1000'],
  },
};

export default function ImportPage() {
  const [activeTab, setActiveTab] = useState<ImportType>('products');
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string[][]>([]);
  const [importing, setImporting] = useState(false);
  const [progress, setProgress] = useState(0);
  const [result, setResult] = useState<ImportResult | null>(null);
  const [dragOver, setDragOver] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  function downloadTemplate() {
    const tpl = TEMPLATES[activeTab];
    const csv = [tpl.headers.join(','), tpl.example.join(',')].join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = `${activeTab}-template.csv`;
    a.click(); URL.revokeObjectURL(url);
  }

  function parseCSVPreview(text: string) {
    const lines = text.split('\n').filter(Boolean).slice(0, 6);
    return lines.map(line => line.split(',').map(v => v.trim().replace(/^"|"$/g, '')));
  }

  function handleFile(f: File) {
    setFile(f);
    setResult(null);
    setProgress(0);
    const reader = new FileReader();
    reader.onload = e => {
      const text = e.target?.result as string;
      setPreview(parseCSVPreview(text));
    };
    reader.readAsText(f);
  }

  function handleDrop(e: React.DragEvent) {
    e.preventDefault();
    setDragOver(false);
    const f = e.dataTransfer.files[0];
    if (f) handleFile(f);
  }

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setDragOver(true);
  }, []);

  function handleImport() {
    if (!file) return;
    setImporting(true);
    setProgress(20);

    const formData = new FormData();
    formData.append('file', file);

    const interval = setInterval(() => setProgress(p => Math.min(p + 15, 85)), 500);

    api.post(`/settings/import/${activeTab}`, formData, {
      headers: { 'Content-Type': 'multipart/form-data' }
    })
      .then(r => {
        setResult(r.data);
        setProgress(100);
      })
      .catch(() => {
        setResult({ imported: 0, skipped: 0, errors: ['Import failed. Please check your file format.'] });
        setProgress(100);
      })
      .finally(() => {
        clearInterval(interval);
        setImporting(false);
      });
  }

  function switchTab(tab: ImportType) {
    setActiveTab(tab);
    setFile(null);
    setPreview([]);
    setResult(null);
    setProgress(0);
  }

  return (
    <div>
      <PageHeader title="Data Import" subtitle="Import data from Excel or CSV files" />

      {/* Tab selector */}
      <div className="flex gap-1 mb-6 border-b border-gray-200 overflow-x-auto">
        {TABS.map(tab => (
          <button
            key={tab.key}
            onClick={() => switchTab(tab.key)}
            className={`px-4 py-2 text-sm font-medium border-b-2 -mb-px whitespace-nowrap transition-colors ${
              activeTab === tab.key
                ? 'border-blue-500 text-blue-400'
                : 'border-transparent text-gray-400 hover:text-[#101828]'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <div className="space-y-5">
        {/* Template download */}
        <div className="bg-white border border-gray-200 rounded-2xl p-5 flex items-center justify-between">
          <div>
            <p className="text-[#101828] font-medium text-sm">Download Template</p>
            <p className="text-gray-400 text-xs mt-0.5">
              Headers: {TEMPLATES[activeTab].headers.join(', ')}
            </p>
          </div>
          <Button variant="secondary" size="sm" icon={<Download className="w-4 h-4" />} onClick={downloadTemplate}>
            Download CSV Template
          </Button>
        </div>

        {/* Drop zone */}
        <div
          onDrop={handleDrop}
          onDragOver={handleDragOver}
          onDragLeave={() => setDragOver(false)}
          onClick={() => fileRef.current?.click()}
          className={`border-2 border-dashed rounded-2xl p-10 text-center cursor-pointer transition-colors ${
            dragOver ? 'border-blue-500 bg-blue-500/5' : 'border-gray-200 hover:border-gray-200 bg-white'
          }`}
        >
          <Upload className="w-10 h-10 text-gray-500 mx-auto mb-3" />
          {file ? (
            <div>
              <p className="text-[#101828] font-medium">{file.name}</p>
              <p className="text-gray-400 text-sm mt-1">{(file.size / 1024).toFixed(1)} KB</p>
            </div>
          ) : (
            <div>
              <p className="text-[#101828] font-medium">Drop your file here</p>
              <p className="text-gray-400 text-sm mt-1">or click to browse — .xlsx, .csv accepted</p>
            </div>
          )}
          <input
            ref={fileRef}
            type="file"
            accept=".xlsx,.csv"
            className="hidden"
            onChange={e => { if (e.target.files?.[0]) handleFile(e.target.files[0]); }}
          />
        </div>

        {/* Preview */}
        {preview.length > 0 && (
          <div className="bg-white border border-gray-200 rounded-2xl overflow-hidden">
            <div className="px-5 py-3 border-b border-gray-200">
              <p className="text-[#101828] font-medium text-sm">Column Mapping Preview</p>
              <p className="text-gray-400 text-xs">Showing first {preview.length - 1} rows</p>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-gray-200">
                    {(preview[0] || []).map((h, i) => (
                      <th key={i} className="px-4 py-2 text-left text-xs font-medium text-blue-400">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-200">
                  {preview.slice(1).map((row, i) => (
                    <tr key={i} className="hover:bg-gray-50">
                      {row.map((cell, j) => (
                        <td key={j} className="px-4 py-2 text-gray-700 text-xs">{cell}</td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Progress */}
        {importing && (
          <div>
            <div className="flex justify-between text-sm mb-1">
              <span className="text-gray-400">Importing...</span>
              <span className="text-[#101828]">{progress}%</span>
            </div>
            <div className="h-2 bg-white rounded-full overflow-hidden">
              <div className="h-full bg-blue-500 rounded-full transition-all duration-300" style={{ width: `${progress}%` }} />
            </div>
          </div>
        )}

        {/* Result */}
        {result && (
          <div className="bg-white border border-gray-200 rounded-2xl p-5 space-y-3">
            <p className="text-[#101828] font-semibold">Import Results</p>
            <div className="grid grid-cols-3 gap-4">
              <div className="flex items-center gap-2">
                <CheckCircle className="w-5 h-5 text-green-400" />
                <div>
                  <p className="text-[#101828] font-semibold">{result.imported}</p>
                  <p className="text-gray-400 text-xs">Imported</p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <AlertCircle className="w-5 h-5 text-yellow-400" />
                <div>
                  <p className="text-[#101828] font-semibold">{result.skipped}</p>
                  <p className="text-gray-400 text-xs">Skipped</p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <XCircle className="w-5 h-5 text-red-400" />
                <div>
                  <p className="text-[#101828] font-semibold">{result.errors.length}</p>
                  <p className="text-gray-400 text-xs">Errors</p>
                </div>
              </div>
            </div>
            {result.errors.length > 0 && (
              <div className="bg-red-500/10 border border-red-500/20 rounded-lg p-3">
                <p className="text-red-400 text-xs font-medium mb-2">Errors:</p>
                <ul className="space-y-1">
                  {result.errors.map((err, i) => (
                    <li key={i} className="text-red-300 text-xs">• {err}</li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}

        {/* Import button */}
        {file && !importing && (
          <Button variant="primary" icon={<FileText className="w-4 h-4" />} onClick={handleImport}>
            Import {TABS.find(t => t.key === activeTab)?.label}
          </Button>
        )}
      </div>
    </div>
  );
}
