"use client";

import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { AlertTriangle, CheckCircle2, Loader2, Database } from "lucide-react";

interface SeedResult {
  success: boolean;
  message: string;
  seeded: {
    warehouse?: string;
    products?: string[];
    customers?: string[];
    vendors?: string[];
    sales_orders?: string[];
    purchase_orders?: string[];
    students?: string[];
    fee_collections?: number;
  };
}

export default function DemoDataPage() {
  const [result, setResult] = useState<SeedResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  const seedMutation = useMutation({
    mutationFn: async () => {
      const res = await api.post("/auth/seed-demo-data");
      return res.data as SeedResult;
    },
    onSuccess: (data) => {
      setResult(data);
      setError(null);
    },
    onError: (err: any) => {
      setError(
        err?.response?.data?.detail ||
        err?.response?.data?.message ||
        "Failed to seed demo data. It may have already been loaded."
      );
      setResult(null);
    },
  });

  return (
    <div className="min-h-screen bg-[#0f172a] text-white p-6 md:p-10">
      <div className="max-w-xl mx-auto space-y-6">
        {/* Header */}
        <div className="flex items-center gap-3">
          <div className="p-2 rounded-lg bg-violet-600/20">
            <Database className="w-6 h-6 text-violet-400" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-white">Load Demo Data</h1>
            <p className="text-slate-400 text-sm mt-0.5">
              Populate your account with realistic sample data to explore the system.
            </p>
          </div>
        </div>

        {/* Warning Banner */}
        <div className="flex items-start gap-3 rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-3">
          <AlertTriangle className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
          <p className="text-sm text-amber-300">
            <span className="font-semibold">Warning:</span> This will add sample data to your account including
            customers, suppliers, products, sales orders, purchase orders, students, and fee collections.
            This action can only be performed once per organisation.
          </p>
        </div>

        {/* Card */}
        <div className="rounded-2xl border border-slate-700/60 bg-slate-800/50 p-6 space-y-4">
          <h2 className="font-semibold text-slate-200">What will be created</h2>
          <ul className="space-y-2 text-sm text-slate-400">
            {[
              "3 customers (Ahmed Traders, National Supply Co, Al-Barakah Enterprises)",
              "3 suppliers / vendors",
              "5 products with opening stock (Basmati Rice, Oil, Sugar, Flour, Salt)",
              "1 warehouse: Main Warehouse",
              "2 confirmed sales orders with 2 line items each",
              "2 purchase orders",
              "3 students (school module)",
              "2 fee collection records",
            ].map((item) => (
              <li key={item} className="flex items-start gap-2">
                <span className="text-violet-400 mt-0.5">•</span>
                {item}
              </li>
            ))}
          </ul>

          <button
            onClick={() => seedMutation.mutate()}
            disabled={seedMutation.isPending || !!result}
            className="w-full flex items-center justify-center gap-2 rounded-xl bg-violet-600 hover:bg-violet-500 disabled:opacity-50 disabled:cursor-not-allowed text-white font-semibold py-3 px-4 transition-colors"
          >
            {seedMutation.isPending ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                Seeding data...
              </>
            ) : result ? (
              <>
                <CheckCircle2 className="w-4 h-4" />
                Demo data loaded
              </>
            ) : (
              <>
                <Database className="w-4 h-4" />
                Load Demo Data
              </>
            )}
          </button>
        </div>

        {/* Error */}
        {error && (
          <div className="flex items-start gap-3 rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3">
            <AlertTriangle className="w-5 h-5 text-red-400 shrink-0 mt-0.5" />
            <p className="text-sm text-red-300">{error}</p>
          </div>
        )}

        {/* Success */}
        {result && (
          <div className="rounded-2xl border border-emerald-500/30 bg-emerald-500/10 p-5 space-y-4">
            <div className="flex items-center gap-2 text-emerald-400">
              <CheckCircle2 className="w-5 h-5" />
              <span className="font-semibold">Demo data loaded successfully!</span>
            </div>
            <div className="space-y-2 text-sm text-slate-300">
              {result.seeded.warehouse && (
                <p><span className="text-slate-400">Warehouse:</span> {result.seeded.warehouse}</p>
              )}
              {result.seeded.products && (
                <p><span className="text-slate-400">Products:</span> {result.seeded.products.join(", ")}</p>
              )}
              {result.seeded.customers && (
                <p><span className="text-slate-400">Customers:</span> {result.seeded.customers.join(", ")}</p>
              )}
              {result.seeded.vendors && (
                <p><span className="text-slate-400">Vendors:</span> {result.seeded.vendors.join(", ")}</p>
              )}
              {result.seeded.sales_orders && (
                <p><span className="text-slate-400">Sales Orders:</span> {result.seeded.sales_orders.join(", ")}</p>
              )}
              {result.seeded.purchase_orders && (
                <p><span className="text-slate-400">Purchase Orders:</span> {result.seeded.purchase_orders.join(", ")}</p>
              )}
              {result.seeded.students && (
                <p><span className="text-slate-400">Students:</span> {result.seeded.students.join(", ")}</p>
              )}
              {result.seeded.fee_collections !== undefined && (
                <p><span className="text-slate-400">Fee Collections:</span> {result.seeded.fee_collections}</p>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
