"use client";

import { useState, useEffect } from "react";
import { api, getErrorMessage } from "@/lib/api";
import toast from "react-hot-toast";
import { TrendingDown, Play, RefreshCw, ChevronDown } from "lucide-react";

interface RunResult {
  processed: number;
  skipped: number;
  total_depreciation: number;
  details: {
    asset_id: string;
    asset_code: string;
    asset_name: string;
    depreciation_amount: number;
    book_value_before: number;
    book_value_after: number;
    method: string;
    status: "processed" | "skipped";
    skip_reason?: string;
  }[];
}

interface DepScheduleEntry {
  period: string;
  depreciation_amount: number;
  book_value_before: number;
  book_value_after: number;
  accumulated_depreciation: number;
}

interface AssetBasic {
  id: string;
  asset_code: string;
  name: string;
}

const currentYear = new Date().getFullYear();
const currentMonth = new Date().getMonth() + 1;

export default function DepreciationPage() {
  const [year, setYear] = useState(currentYear);
  const [month, setMonth] = useState(currentMonth);
  const [running, setRunning] = useState(false);
  const [result, setResult] = useState<RunResult | null>(null);

  const [assets, setAssets] = useState<AssetBasic[]>([]);
  const [selectedAsset, setSelectedAsset] = useState("");
  const [schedule, setSchedule] = useState<DepScheduleEntry[]>([]);
  const [scheduleLoading, setScheduleLoading] = useState(false);

  useEffect(() => {
    api.get("/assets/register", { params: { page_size: 200 } })
      .then((r) => setAssets(Array.isArray(r.data) ? r.data : (r.data.items ?? [])))
      .catch(() => {});
  }, []);

  const handleRun = async () => {
    setRunning(true);
    setResult(null);
    try {
      const { data } = await api.post("/assets/depreciation/run", { year, month });
      setResult(data);
      toast.success(`Processed ${data.processed} assets`);
    } catch (e) {
      toast.error(getErrorMessage(e));
    } finally {
      setRunning(false);
    }
  };

  const loadSchedule = async (assetId: string) => {
    if (!assetId) { setSchedule([]); return; }
    setScheduleLoading(true);
    try {
      const { data } = await api.get(`/assets/depreciation/asset/${assetId}`);
      setSchedule(Array.isArray(data) ? data : (data.schedule ?? data.items ?? []));
    } catch (e) {
      toast.error(getErrorMessage(e));
    } finally {
      setScheduleLoading(false);
    }
  };

  const MONTHS = [
    "January","February","March","April","May","June",
    "July","August","September","October","November","December",
  ];

  const fmt = (n: number) => `$${n.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white flex items-center gap-2.5">
            <TrendingDown className="w-6 h-6 text-amber-400" /> Depreciation
          </h1>
          <p className="text-gray-500 text-sm mt-0.5">Run depreciation and view schedules</p>
        </div>
      </div>

      {/* Run Depreciation */}
      <div className="rounded-2xl border border-white/[0.07] bg-white/[0.02] p-6">
        <h2 className="text-base font-semibold text-white mb-4 flex items-center gap-2">
          <Play className="w-4 h-4 text-amber-400" /> Run Depreciation
        </h2>
        <div className="flex items-end gap-4 flex-wrap">
          <div>
            <label className="block text-xs text-gray-500 uppercase tracking-wider mb-1.5">Year</label>
            <select
              value={year}
              onChange={(e) => setYear(parseInt(e.target.value))}
              className="bg-white/[0.04] border border-white/[0.08] text-gray-300 rounded-xl px-3.5 py-2.5 text-sm focus:outline-none"
            >
              {[currentYear - 2, currentYear - 1, currentYear, currentYear + 1].map((y) => (
                <option key={y} value={y}>{y}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs text-gray-500 uppercase tracking-wider mb-1.5">Month</label>
            <select
              value={month}
              onChange={(e) => setMonth(parseInt(e.target.value))}
              className="bg-white/[0.04] border border-white/[0.08] text-gray-300 rounded-xl px-3.5 py-2.5 text-sm focus:outline-none"
            >
              {MONTHS.map((m, i) => (
                <option key={i + 1} value={i + 1}>{m}</option>
              ))}
            </select>
          </div>
          <button
            onClick={handleRun}
            disabled={running}
            className="flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold text-white disabled:opacity-60 transition-opacity"
            style={{ background: "linear-gradient(135deg, #f59e0b, #d97706)" }}
          >
            {running ? (
              <><RefreshCw className="w-4 h-4 animate-spin" /> Running…</>
            ) : (
              <><Play className="w-4 h-4" /> Run Depreciation</>
            )}
          </button>
        </div>

        {/* Result */}
        {result && (
          <div className="mt-6 space-y-4">
            <div className="grid grid-cols-3 gap-4">
              <div className="rounded-xl border p-4" style={{ background: "#10b98108", borderColor: "#10b98125" }}>
                <p className="text-xs text-gray-500 uppercase tracking-wider">Processed</p>
                <p className="text-2xl font-bold text-emerald-400 mt-1">{result.processed}</p>
              </div>
              <div className="rounded-xl border p-4" style={{ background: "#6b728008", borderColor: "#6b728025" }}>
                <p className="text-xs text-gray-500 uppercase tracking-wider">Skipped</p>
                <p className="text-2xl font-bold text-gray-400 mt-1">{result.skipped}</p>
              </div>
              <div className="rounded-xl border p-4" style={{ background: "#f59e0b08", borderColor: "#f59e0b25" }}>
                <p className="text-xs text-gray-500 uppercase tracking-wider">Total Depreciation</p>
                <p className="text-2xl font-bold text-amber-400 mt-1">{fmt(result.total_depreciation)}</p>
              </div>
            </div>

            {result.details.length > 0 && (
              <div className="rounded-xl border border-white/[0.06] overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full">
                    <thead>
                      <tr className="border-b border-white/[0.06] bg-white/[0.02]">
                        {["Code", "Asset Name", "Method", "Book Value Before", "Depreciation", "Book Value After", "Status"].map((h) => (
                          <th key={h} className="text-left text-xs text-gray-500 uppercase tracking-wider px-4 py-3 whitespace-nowrap">{h}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/[0.04]">
                      {result.details.map((d, i) => (
                        <tr key={i} className="hover:bg-white/[0.02] transition-colors">
                          <td className="px-4 py-3 text-xs font-mono text-indigo-400">{d.asset_code}</td>
                          <td className="px-4 py-3 text-sm text-gray-200">{d.asset_name}</td>
                          <td className="px-4 py-3 text-xs text-gray-500 capitalize">{d.method?.replace(/_/g, " ")}</td>
                          <td className="px-4 py-3 text-sm text-gray-300">{fmt(d.book_value_before)}</td>
                          <td className="px-4 py-3 text-sm text-amber-400 font-medium">{fmt(d.depreciation_amount)}</td>
                          <td className="px-4 py-3 text-sm text-white font-medium">{fmt(d.book_value_after)}</td>
                          <td className="px-4 py-3">
                            <span
                              className="text-xs px-2 py-0.5 rounded-full font-medium"
                              style={
                                d.status === "processed"
                                  ? { color: "#10b981", background: "#10b98120" }
                                  : { color: "#6b7280", background: "#6b728020" }
                              }
                            >
                              {d.status === "processed" ? "Processed" : d.skip_reason ?? "Skipped"}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Depreciation Schedule */}
      <div className="rounded-2xl border border-white/[0.07] bg-white/[0.02] p-6">
        <h2 className="text-base font-semibold text-white mb-4 flex items-center gap-2">
          <TrendingDown className="w-4 h-4 text-indigo-400" /> Depreciation Schedule
        </h2>
        <div className="flex items-center gap-3 mb-5">
          <div className="relative flex-1 max-w-xs">
            <select
              value={selectedAsset}
              onChange={(e) => { setSelectedAsset(e.target.value); loadSchedule(e.target.value); }}
              className="w-full appearance-none bg-white/[0.04] border border-white/[0.08] text-gray-300 rounded-xl px-3.5 py-2.5 pr-8 text-sm focus:outline-none"
            >
              <option value="">— Select an Asset —</option>
              {assets.map((a) => (
                <option key={a.id} value={a.id}>{a.asset_code} — {a.name}</option>
              ))}
            </select>
            <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500 pointer-events-none" />
          </div>
        </div>

        {scheduleLoading ? (
          <div className="flex justify-center py-8">
            <div className="w-6 h-6 border-2 border-indigo-500 border-t-transparent rounded-full animate-spin" />
          </div>
        ) : selectedAsset && schedule.length === 0 ? (
          <p className="text-gray-500 text-sm text-center py-8">No depreciation schedule found for this asset</p>
        ) : schedule.length > 0 ? (
          <div className="rounded-xl border border-white/[0.06] overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="border-b border-white/[0.06] bg-white/[0.02]">
                    {["Period", "Book Value Before", "Depreciation", "Book Value After", "Accumulated Dep."].map((h) => (
                      <th key={h} className="text-left text-xs text-gray-500 uppercase tracking-wider px-4 py-3 whitespace-nowrap">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.04]">
                  {schedule.map((entry, i) => (
                    <tr key={i} className="hover:bg-white/[0.02] transition-colors">
                      <td className="px-4 py-3 text-sm font-medium text-gray-200">{entry.period}</td>
                      <td className="px-4 py-3 text-sm text-gray-300">{fmt(entry.book_value_before)}</td>
                      <td className="px-4 py-3 text-sm text-amber-400 font-medium">{fmt(entry.depreciation_amount)}</td>
                      <td className="px-4 py-3 text-sm text-white font-medium">{fmt(entry.book_value_after)}</td>
                      <td className="px-4 py-3 text-sm text-gray-400">{fmt(entry.accumulated_depreciation)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        ) : (
          <p className="text-gray-600 text-sm text-center py-8">Select an asset to view its depreciation schedule</p>
        )}
      </div>
    </div>
  );
}
