"use client";
import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { DollarSign, CheckCircle, Clock, TrendingUp } from "lucide-react";

interface Order {
  id: string;
  indent_number: string;
  buyer_name: string;
  order_date: string;
  commission_rate: number;
  commission_status: string;
  total_value: number;
  commission_amount: number;
  currency: string;
}

const STATUS_STYLES: Record<string, string> = {
  pending: "bg-yellow-500/15 text-yellow-400",
  invoiced: "bg-blue-500/15 text-blue-400",
  received: "bg-green-500/15 text-green-400",
};

export default function CommissionPage() {
  const [orders, setOrders] = useState<Order[]>([]);
  const [summary, setSummary] = useState({ total_commission: 0, commission_received: 0, commission_pending: 0 });

  useEffect(() => {
    api.get("/indenting/orders?page_size=100").then(r => setOrders(r.data?.items || [])).catch(() => {});
    api.get("/indenting/orders/summary").then(r => r.data).then(setSummary).catch(() => {});
  }, []);

  const updateCommStatus = async (id: string, commission_status: string) => {
    await api.put(`/indenting/orders/${id}/status`, { commission_status }).then(r => r.data);
    const r = await api.get("/indenting/orders?page_size=100").then(r => r.data);
    setOrders(r.items || []);
    const s = await api.get("/indenting/orders/summary").then(r => r.data);
    setSummary(s);
  };

  const byStatus = (s: string) => orders.filter(o => o.commission_status === s);

  return (
    <div className="p-6 space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#101828]">Commission Report</h1>
        <p className="text-gray-400 text-sm mt-1">Track earned, invoiced & received commissions</p>
      </div>

      {/* Summary */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {[
          { label: "Total Earned", value: summary.total_commission, icon: TrendingUp, color: "violet" },
          { label: "Received", value: summary.commission_received, icon: CheckCircle, color: "green" },
          { label: "Pending / Invoiced", value: summary.commission_pending, icon: Clock, color: "yellow" },
        ].map(({ label, value, icon: Icon, color }) => (
          <div key={label} className="bg-gray-50 border border-gray-200 rounded-2xl p-5">
            <div className="flex items-center justify-between mb-3">
              <p className="text-xs text-gray-500 uppercase tracking-wide">{label}</p>
              <Icon className={`w-4 h-4 text-${color}-400`} />
            </div>
            <p className="text-2xl font-bold text-[#101828]">${value.toLocaleString(undefined, { maximumFractionDigits: 0 })}</p>
          </div>
        ))}
      </div>

      {/* Commission table */}
      <div className="bg-gray-50 border border-gray-200 rounded-2xl overflow-hidden">
        <div className="px-6 py-4 border-b border-gray-200">
          <h2 className="text-sm font-semibold text-[#101828]">All Commission Entries</h2>
        </div>
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-gray-200">
              {["Indent #", "Buyer", "Date", "Order Value", "Rate", "Commission", "Status"].map(h => (
                <th key={h} className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide">{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {orders.map(o => (
              <tr key={o.id} className="border-b border-gray-200 hover:bg-gray-50">
                <td className="px-4 py-3 font-mono text-violet-300">{o.indent_number}</td>
                <td className="px-4 py-3 text-[#101828]">{o.buyer_name}</td>
                <td className="px-4 py-3 text-gray-400">{o.order_date}</td>
                <td className="px-4 py-3 text-gray-700">{o.currency} {o.total_value.toLocaleString()}</td>
                <td className="px-4 py-3 text-gray-400">{o.commission_rate}%</td>
                <td className="px-4 py-3 font-semibold text-green-400">${o.commission_amount.toLocaleString()}</td>
                <td className="px-4 py-3">
                  <select value={o.commission_status}
                    onChange={e => updateCommStatus(o.id, e.target.value)}
                    className={`text-xs font-semibold px-2 py-1 rounded-full border-0 cursor-pointer ${STATUS_STYLES[o.commission_status] || "bg-gray-500/15 text-gray-400"}`}>
                    <option value="pending">PENDING</option>
                    <option value="invoiced">INVOICED</option>
                    <option value="received">RECEIVED</option>
                  </select>
                </td>
              </tr>
            ))}
            {orders.length === 0 && (
              <tr><td colSpan={7} className="px-4 py-12 text-center text-gray-500">No commission entries yet</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
