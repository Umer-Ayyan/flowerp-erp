"use client";
import { useParams } from "next/navigation";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api";
import toast from "react-hot-toast";
import { ArrowLeft, CheckCircle } from "lucide-react";
import Link from "next/link";

interface Installment { id: string; installment_number: number; due_date: string; amount: number; paid_date: string | null; paid_amount: number; status: string; }
interface Booking { id: string; customer_name: string; customer_phone: string; property_name: string; unit_number: string; total_price: number; paid_amount: number; remaining_amount: number; monthly_installment: number; status: string; booking_date: string; }

const STATUS_COLOR: Record<string,string> = { pending:"bg-yellow-500/20 text-yellow-400", paid:"bg-green-500/20 text-green-400", overdue:"bg-red-500/20 text-red-400" };

export default function BookingDetailPage() {
  const { id } = useParams<{ id: string }>();
  const qc = useQueryClient();

  const { data: booking } = useQuery<Booking>({ queryKey: ["re-booking", id], queryFn: () => api.get(`/real-estate/bookings/${id}`).then(r => r.data) });
  const { data: installments = [] } = useQuery<Installment[]>({ queryKey: ["re-installments", id], queryFn: () => api.get(`/real-estate/bookings/${id}/installments`).then(r => r.data) });

  const generate = useMutation({ mutationFn: () => api.post(`/real-estate/bookings/${id}/installments/generate`), onSuccess: () => { toast.success("Installments generated!"); qc.invalidateQueries({ queryKey: ["re-installments", id] }); }, onError: () => toast.error("Failed") });

  const markPaid = useMutation({
    mutationFn: (instId: string) => api.put(`/real-estate/installments/${instId}/pay`, { paid_amount: installments.find(i=>i.id===instId)?.amount||0, paid_date: new Date().toISOString().split("T")[0] }),
    onSuccess: () => { toast.success("Marked as paid!"); qc.invalidateQueries({ queryKey: ["re-installments", id] }); qc.invalidateQueries({ queryKey: ["re-booking", id] }); },
    onError: () => toast.error("Failed")
  });

  if (!booking) return <div className="text-center py-20 text-gray-500">Loading…</div>;

  const paidCount = installments.filter(i => i.status === "paid").length;

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-4">
        <Link href="/real-estate/bookings" className="w-8 h-8 rounded-xl bg-white/[0.04] border border-white/[0.08] flex items-center justify-center hover:bg-white/[0.08] transition-all"><ArrowLeft className="w-4 h-4 text-gray-400" /></Link>
        <div><h1 className="text-2xl font-bold text-white">Booking — {booking.unit_number}</h1><p className="text-gray-400 text-sm mt-0.5">{booking.customer_name} · {booking.property_name}</p></div>
      </div>

      {/* Summary */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {[
          { label: "Total Price", value: `PKR ${booking.total_price?.toLocaleString()}`, color: "text-white" },
          { label: "Paid", value: `PKR ${booking.paid_amount?.toLocaleString()}`, color: "text-green-400" },
          { label: "Remaining", value: `PKR ${booking.remaining_amount?.toLocaleString()}`, color: "text-orange-400" },
          { label: "Monthly", value: `PKR ${booking.monthly_installment?.toLocaleString()}`, color: "text-violet-400" },
        ].map(c => (
          <div key={c.label} className="bg-[#0f172a] border border-white/[0.06] rounded-2xl p-4">
            <p className="text-xs text-gray-500 mb-1">{c.label}</p>
            <p className={`text-xl font-bold ${c.color}`}>{c.value}</p>
          </div>
        ))}
      </div>

      {/* Installments */}
      <div className="bg-[#0f172a] rounded-2xl border border-white/[0.06] overflow-hidden">
        <div className="px-5 py-4 border-b border-white/[0.06] flex items-center justify-between">
          <div><h2 className="font-semibold text-white text-sm">Installment Schedule</h2><p className="text-xs text-gray-500 mt-0.5">{paidCount}/{installments.length} paid</p></div>
          {installments.length === 0 && (
            <button onClick={() => generate.mutate()} disabled={generate.isPending} className="text-xs bg-violet-600 hover:bg-violet-500 text-white px-4 py-1.5 rounded-lg font-medium transition-all disabled:opacity-50">{generate.isPending?"Generating…":"Generate Installments"}</button>
          )}
        </div>

        {installments.length > 0 ? (
          <table className="w-full">
            <thead><tr className="border-b border-white/[0.06]">{["#","Due Date","Amount","Paid Date","Paid Amount","Status",""].map(h=><th key={h} className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase">{h}</th>)}</tr></thead>
            <tbody>{installments.map(inst => (
              <tr key={inst.id} className={`border-b border-white/[0.04] ${inst.status==="overdue"?"bg-red-500/5":""}`}>
                <td className="px-4 py-3 text-sm text-gray-400">#{inst.installment_number}</td>
                <td className="px-4 py-3 text-sm text-white">{inst.due_date}</td>
                <td className="px-4 py-3 text-sm font-semibold text-white">PKR {inst.amount?.toLocaleString()}</td>
                <td className="px-4 py-3 text-sm text-gray-400">{inst.paid_date||"—"}</td>
                <td className="px-4 py-3 text-sm text-green-400">{inst.paid_amount ? `PKR ${inst.paid_amount.toLocaleString()}` : "—"}</td>
                <td className="px-4 py-3"><span className={`text-xs px-2 py-0.5 rounded-full ${STATUS_COLOR[inst.status]||""}`}>{inst.status}</span></td>
                <td className="px-4 py-3">
                  {inst.status !== "paid" && (
                    <button onClick={() => markPaid.mutate(inst.id)} disabled={markPaid.isPending} className="flex items-center gap-1 text-xs text-green-400 hover:text-green-300 transition-colors disabled:opacity-50">
                      <CheckCircle className="w-3.5 h-3.5" /> Mark Paid
                    </button>
                  )}
                </td>
              </tr>
            ))}</tbody>
          </table>
        ) : (
          <div className="text-center py-12 text-gray-500 text-sm">No installments generated yet. Click "Generate Installments" to create the payment schedule.</div>
        )}
      </div>
    </div>
  );
}
