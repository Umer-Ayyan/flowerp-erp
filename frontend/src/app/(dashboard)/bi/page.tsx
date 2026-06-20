"use client";

import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import {
  AreaChart, Area, BarChart, Bar, LineChart, Line,
  XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend,
} from "recharts";
import {
  TrendingUp, DollarSign, Package, Users, Briefcase,
  ShoppingCart, AlertTriangle, BarChart3, ArrowUpRight,
  ArrowDownRight, Landmark, Target, RefreshCw, Loader2,
} from "lucide-react";

interface BIData {
  sales: { order_count: number; revenue: number; avg_order: number };
  finance: { income: number; expenses: number; profit: number; profit_margin: number };
  inventory: { total_products: number; stock_value: number; low_stock_count: number };
  crm: { total_leads: number; pipeline_value: number; won_this_period: number; active_leads: number };
  hr: { headcount: number };
  assets: { count: number; value: number };
  monthly_trend: { month: string; revenue: number; expenses: number; profit: number }[];
  top_products: { name: string; qty: number; revenue: number }[];
  top_customers: { name: string; revenue: number; orders: number }[];
  cash_flow: { month: string; income: number; expenses: number; net: number }[];
  inventory_by_category: { category: string; count: number; value: number }[];
  open_payables: { count: number; value: number };
  open_receivables: { count: number; value: number };
}

const COLORS = ["#6366f1", "#10b981", "#f59e0b", "#ef4444", "#3b82f6", "#8b5cf6", "#ec4899", "#14b8a6"];

function fmt(n: number, short = false): string {
  if (short) {
    if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
    if (n >= 1_000) return `${(n / 1_000).toFixed(0)}K`;
    return String(Math.round(n));
  }
  return n.toLocaleString("en-PK", { maximumFractionDigits: 0 });
}

function KPICard({ label, value, sub, icon: Icon, color, trend }: {
  label: string; value: string; sub?: string; icon: any; color: string; trend?: "up" | "down" | "neutral";
}) {
  return (
    <div className="bg-white/5 border border-white/10 rounded-2xl p-5 hover:bg-white/8 transition-all">
      <div className="flex items-center justify-between mb-4">
        <span className="text-gray-400 text-sm font-medium">{label}</span>
        <div className={`p-2.5 rounded-xl ${color}`}>
          <Icon className="w-4 h-4 text-white" />
        </div>
      </div>
      <p className="text-2xl font-extrabold text-white tracking-tight">{value}</p>
      {sub && (
        <p className="text-gray-500 text-xs mt-1.5 flex items-center gap-1">
          {trend === "up" && <ArrowUpRight className="w-3 h-3 text-emerald-400" />}
          {trend === "down" && <ArrowDownRight className="w-3 h-3 text-red-400" />}
          {sub}
        </p>
      )}
    </div>
  );
}

const TooltipStyle = {
  contentStyle: { background: "#1a1d2e", border: "1px solid rgba(255,255,255,0.1)", borderRadius: "12px", color: "#fff" },
  labelStyle: { color: "#9ca3af" },
};

export default function BIDashboard() {
  const [data, setData] = useState<BIData | null>(null);
  const [days, setDays] = useState(30);
  const [loading, setLoading] = useState(true);
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);

  const load = async () => {
    setLoading(true);
    try {
      const { data: d } = await api.get(`/reporting/bi/summary?days=${days}`);
      setData(d);
      setLastUpdated(new Date());
    } catch { }
    setLoading(false);
  };

  useEffect(() => { load(); }, [days]);

  if (loading && !data) return (
    <div className="flex items-center justify-center h-64">
      <Loader2 className="w-10 h-10 animate-spin text-violet-500" />
    </div>
  );

  if (!data) return <div className="p-8 text-gray-500">No data available</div>;

  const maxTopProduct = Math.max(...data.top_products.map(p => p.revenue), 1);
  const maxTopCustomer = Math.max(...data.top_customers.map(c => c.revenue), 1);
  const maxCategory = Math.max(...data.inventory_by_category.map(c => c.value), 1);

  return (
    <div className="p-6 max-w-[1400px] mx-auto space-y-6">

      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-white flex items-center gap-2">
            <BarChart3 className="w-6 h-6 text-violet-400" />
            Business Intelligence
          </h1>
          <p className="text-gray-500 text-sm mt-1">
            Real-time analytics across all modules
            {lastUpdated && <span className="ml-2 text-gray-600">· Updated {lastUpdated.toLocaleTimeString()}</span>}
          </p>
        </div>
        <div className="flex items-center gap-3">
          <select value={days} onChange={e => setDays(Number(e.target.value))}
            className="px-3 py-2 bg-white/5 border border-white/10 rounded-xl text-sm text-white focus:outline-none">
            {[7, 30, 90, 180, 365].map(d => (
              <option key={d} value={d} className="bg-[#1a1d2e]">Last {d} days</option>
            ))}
          </select>
          <button onClick={load} disabled={loading}
            className="flex items-center gap-2 px-3 py-2 bg-violet-500/10 border border-violet-500/20 rounded-xl text-violet-400 text-sm hover:bg-violet-500/20 transition-all disabled:opacity-50">
            <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} /> Refresh
          </button>
        </div>
      </div>

      {/* Top KPI Row */}
      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-4">
        <KPICard label="Revenue" value={`PKR ${fmt(data.sales.revenue, true)}`}
          sub={`${data.sales.order_count} orders`} icon={ShoppingCart} color="bg-violet-500/20" trend="up" />
        <KPICard label="Net Profit" value={`PKR ${fmt(data.finance.profit, true)}`}
          sub={`${data.finance.profit_margin}% margin`} icon={TrendingUp}
          color={data.finance.profit >= 0 ? "bg-emerald-500/20" : "bg-red-500/20"}
          trend={data.finance.profit >= 0 ? "up" : "down"} />
        <KPICard label="Pipeline" value={`PKR ${fmt(data.crm.pipeline_value, true)}`}
          sub={`${data.crm.active_leads} active leads`} icon={Target} color="bg-blue-500/20" />
        <KPICard label="Stock Value" value={`PKR ${fmt(data.inventory.stock_value, true)}`}
          sub={data.inventory.low_stock_count > 0 ? `⚠ ${data.inventory.low_stock_count} low stock` : `${data.inventory.total_products} products`}
          icon={Package} color="bg-amber-500/20"
          trend={data.inventory.low_stock_count > 0 ? "down" : "neutral"} />
        <KPICard label="Receivables" value={`PKR ${fmt(data.open_receivables.value, true)}`}
          sub={`${data.open_receivables.count} open invoices`} icon={DollarSign} color="bg-cyan-500/20" />
        <KPICard label="Headcount" value={String(data.hr.headcount)}
          sub={`${data.assets.count} active assets`} icon={Users} color="bg-pink-500/20" />
      </div>

      {/* Revenue & Profit Trend */}
      <div className="bg-white/5 border border-white/10 rounded-2xl p-6">
        <h2 className="text-white font-bold mb-1">Revenue & Profit Trend</h2>
        <p className="text-gray-500 text-xs mb-5">Monthly breakdown — last 12 months</p>
        <ResponsiveContainer width="100%" height={280}>
          <AreaChart data={data.monthly_trend} margin={{ top: 5, right: 10, left: 0, bottom: 0 }}>
            <defs>
              <linearGradient id="revGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#6366f1" stopOpacity={0.3} />
                <stop offset="95%" stopColor="#6366f1" stopOpacity={0} />
              </linearGradient>
              <linearGradient id="profGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#10b981" stopOpacity={0.3} />
                <stop offset="95%" stopColor="#10b981" stopOpacity={0} />
              </linearGradient>
              <linearGradient id="expGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#ef4444" stopOpacity={0.2} />
                <stop offset="95%" stopColor="#ef4444" stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
            <XAxis dataKey="month" tick={{ fill: "#9ca3af", fontSize: 11 }} axisLine={false} tickLine={false} />
            <YAxis tick={{ fill: "#9ca3af", fontSize: 11 }} axisLine={false} tickLine={false}
              tickFormatter={v => `${fmt(v, true)}`} />
            <Tooltip {...TooltipStyle} formatter={(v: any, name: string) => [`PKR ${fmt(v)}`, name]} />
            <Legend wrapperStyle={{ color: "#9ca3af", fontSize: 12 }} />
            <Area type="monotone" dataKey="revenue" stroke="#6366f1" strokeWidth={2}
              fill="url(#revGrad)" name="Revenue" />
            <Area type="monotone" dataKey="expenses" stroke="#ef4444" strokeWidth={2}
              fill="url(#expGrad)" name="Expenses" />
            <Area type="monotone" dataKey="profit" stroke="#10b981" strokeWidth={2}
              fill="url(#profGrad)" name="Profit" />
          </AreaChart>
        </ResponsiveContainer>
      </div>

      {/* Row 2: Cash Flow + Top Products */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        {/* Cash Flow */}
        <div className="bg-white/5 border border-white/10 rounded-2xl p-6">
          <h2 className="text-white font-bold mb-1">Cash Flow</h2>
          <p className="text-gray-500 text-xs mb-5">Income vs Expenses — last 6 months</p>
          <ResponsiveContainer width="100%" height={220}>
            <BarChart data={data.cash_flow} margin={{ top: 5, right: 10, left: 0, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
              <XAxis dataKey="month" tick={{ fill: "#9ca3af", fontSize: 11 }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fill: "#9ca3af", fontSize: 11 }} axisLine={false} tickLine={false}
                tickFormatter={v => fmt(v, true)} />
              <Tooltip {...TooltipStyle} formatter={(v: any, name: string) => [`PKR ${fmt(v)}`, name]} />
              <Legend wrapperStyle={{ color: "#9ca3af", fontSize: 12 }} />
              <Bar dataKey="income" fill="#6366f1" radius={[4, 4, 0, 0]} name="Income" />
              <Bar dataKey="expenses" fill="#ef4444" radius={[4, 4, 0, 0]} name="Expenses" />
            </BarChart>
          </ResponsiveContainer>
          {/* Net summary */}
          <div className="flex items-center gap-4 mt-4 pt-4 border-t border-white/10">
            <div>
              <p className="text-gray-500 text-xs">Total Income</p>
              <p className="text-white font-bold text-sm">PKR {fmt(data.finance.income)}</p>
            </div>
            <div>
              <p className="text-gray-500 text-xs">Total Expenses</p>
              <p className="text-white font-bold text-sm">PKR {fmt(data.finance.expenses)}</p>
            </div>
            <div>
              <p className="text-gray-500 text-xs">Net</p>
              <p className={`font-bold text-sm ${data.finance.profit >= 0 ? "text-emerald-400" : "text-red-400"}`}>
                PKR {fmt(data.finance.profit)}
              </p>
            </div>
          </div>
        </div>

        {/* Top Products */}
        <div className="bg-white/5 border border-white/10 rounded-2xl p-6">
          <h2 className="text-white font-bold mb-1">Top Products by Revenue</h2>
          <p className="text-gray-500 text-xs mb-5">Best performing SKUs this period</p>
          {data.top_products.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-40 text-gray-600">
              <Package className="w-8 h-8 mb-2 opacity-30" />
              <p className="text-sm">No sales data yet</p>
            </div>
          ) : (
            <div className="space-y-3">
              {data.top_products.slice(0, 7).map((p, i) => (
                <div key={p.name}>
                  <div className="flex items-center justify-between mb-1">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="text-gray-600 text-xs w-4 shrink-0">{i + 1}</span>
                      <span className="text-gray-300 text-sm truncate">{p.name}</span>
                    </div>
                    <span className="text-white text-sm font-semibold ml-2 shrink-0">
                      PKR {fmt(p.revenue, true)}
                    </span>
                  </div>
                  <div className="h-1.5 rounded-full bg-white/10">
                    <div className="h-1.5 rounded-full transition-all"
                      style={{ width: `${Math.round(p.revenue / maxTopProduct * 100)}%`, background: COLORS[i % COLORS.length] }} />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Row 3: Top Customers + Inventory by Category + Payables/Receivables */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
        {/* Top Customers */}
        <div className="bg-white/5 border border-white/10 rounded-2xl p-6">
          <h2 className="text-white font-bold mb-5">Top Customers</h2>
          {data.top_customers.length === 0 ? (
            <div className="text-center py-8 text-gray-600 text-sm">No customer data</div>
          ) : (
            <div className="space-y-3">
              {data.top_customers.map((c, i) => (
                <div key={c.name} className="flex items-center gap-3">
                  <div className="w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold text-white shrink-0"
                    style={{ background: COLORS[i % COLORS.length] }}>
                    {c.name.charAt(0).toUpperCase()}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-white text-sm font-medium truncate">{c.name}</p>
                    <p className="text-gray-500 text-xs">{c.orders} orders</p>
                  </div>
                  <span className="text-white font-semibold text-sm shrink-0">PKR {fmt(c.revenue, true)}</span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Inventory by Category */}
        <div className="bg-white/5 border border-white/10 rounded-2xl p-6">
          <h2 className="text-white font-bold mb-5">Inventory by Category</h2>
          {data.inventory_by_category.length === 0 ? (
            <div className="text-center py-8 text-gray-600 text-sm">No inventory data</div>
          ) : (
            <div className="space-y-3">
              {data.inventory_by_category.map((c, i) => (
                <div key={c.category}>
                  <div className="flex justify-between text-sm mb-1">
                    <span className="text-gray-300 truncate">{c.category}</span>
                    <span className="text-gray-400 ml-2 shrink-0">{c.count} items</span>
                  </div>
                  <div className="h-2 rounded-full bg-white/10">
                    <div className="h-2 rounded-full transition-all"
                      style={{ width: `${Math.round(c.value / maxCategory * 100)}%`, background: COLORS[i % COLORS.length] }} />
                  </div>
                  <p className="text-right text-gray-500 text-xs mt-0.5">PKR {fmt(c.value, true)}</p>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Financial Health */}
        <div className="bg-white/5 border border-white/10 rounded-2xl p-6 space-y-4">
          <h2 className="text-white font-bold">Financial Health</h2>

          {/* Receivables */}
          <div className="bg-blue-500/10 border border-blue-500/20 rounded-xl p-4">
            <div className="flex items-center justify-between mb-1">
              <span className="text-blue-400 text-sm font-semibold flex items-center gap-1.5">
                <ArrowUpRight className="w-4 h-4" /> Receivables
              </span>
              <span className="text-white font-bold">PKR {fmt(data.open_receivables.value, true)}</span>
            </div>
            <p className="text-blue-300/60 text-xs">{data.open_receivables.count} open invoices</p>
          </div>

          {/* Payables */}
          <div className="bg-red-500/10 border border-red-500/20 rounded-xl p-4">
            <div className="flex items-center justify-between mb-1">
              <span className="text-red-400 text-sm font-semibold flex items-center gap-1.5">
                <ArrowDownRight className="w-4 h-4" /> Payables
              </span>
              <span className="text-white font-bold">PKR {fmt(data.open_payables.value, true)}</span>
            </div>
            <p className="text-red-300/60 text-xs">{data.open_payables.count} pending POs</p>
          </div>

          {/* Net Working Capital */}
          <div className="bg-white/5 rounded-xl p-4">
            <p className="text-gray-400 text-xs mb-1">Net Working Capital</p>
            <p className={`text-xl font-extrabold ${data.open_receivables.value >= data.open_payables.value ? "text-emerald-400" : "text-red-400"}`}>
              PKR {fmt(data.open_receivables.value - data.open_payables.value, true)}
            </p>
          </div>

          {/* CRM */}
          <div className="bg-violet-500/10 border border-violet-500/20 rounded-xl p-4">
            <div className="flex items-center justify-between mb-1">
              <span className="text-violet-400 text-sm font-semibold flex items-center gap-1.5">
                <Target className="w-4 h-4" /> CRM Pipeline
              </span>
              <span className="text-white font-bold">PKR {fmt(data.crm.pipeline_value, true)}</span>
            </div>
            <p className="text-violet-300/60 text-xs">{data.crm.won_this_period} deals won · {data.crm.active_leads} active</p>
          </div>

          {/* Assets */}
          <div className="bg-amber-500/10 border border-amber-500/20 rounded-xl p-4">
            <div className="flex items-center justify-between mb-1">
              <span className="text-amber-400 text-sm font-semibold flex items-center gap-1.5">
                <Landmark className="w-4 h-4" /> Total Assets
              </span>
              <span className="text-white font-bold">PKR {fmt(data.assets.value, true)}</span>
            </div>
            <p className="text-amber-300/60 text-xs">{data.assets.count} active assets</p>
          </div>
        </div>
      </div>

      {/* Low Stock Alert */}
      {data.inventory.low_stock_count > 0 && (
        <div className="flex items-center gap-3 px-5 py-3 bg-amber-500/10 border border-amber-500/20 rounded-xl">
          <AlertTriangle className="w-5 h-5 text-amber-400 shrink-0" />
          <p className="text-amber-300 text-sm">
            <span className="font-bold">{data.inventory.low_stock_count} products</span> are below reorder level.{" "}
            <a href="/inventory" className="underline underline-offset-2 hover:text-amber-200">View inventory →</a>
          </p>
        </div>
      )}
    </div>
  );
}
