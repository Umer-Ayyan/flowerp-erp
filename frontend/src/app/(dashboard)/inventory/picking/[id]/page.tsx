"use client";
import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useParams, useRouter } from "next/navigation";
import { api } from "@/lib/api";
import toast from "react-hot-toast";
import {
  ArrowLeft, CheckCircle2, SkipForward, Package,
  MapPin, ChevronDown, ChevronUp, Loader2, Trophy, ClipboardList
} from "lucide-react";

interface PickItem {
  id: string; product_name: string; sku: string | null;
  location: string | null; quantity_ordered: number;
  quantity_picked: number; unit: string; status: string;
  picked_at: string | null; notes: string | null;
}
interface PickList {
  id: string; pick_number: string; sales_order_number: string;
  customer_name: string; warehouse_name: string | null;
  assigned_to: string | null; status: string;
  items_total: number; items_done: number; progress_percent: number;
  items: PickItem[];
}

const STATUS_BG: Record<string, string> = {
  pending: "bg-yellow-500/20 text-yellow-400",
  picked:  "bg-green-500/20 text-green-400",
  partial: "bg-blue-500/20 text-blue-400",
  skipped: "bg-gray-500/20 text-gray-400",
};

export default function PickingDetailPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const qc = useQueryClient();

  const [expandedItem, setExpandedItem] = useState<string | null>(null);
  const [partialQty, setPartialQty] = useState<Record<string, string>>({});
  const [completing, setCompleting] = useState(false);

  const { data: pl, isLoading } = useQuery<PickList>({
    queryKey: ["pick-list", id],
    queryFn: () => api.get(`/inventory/picking/${id}`).then(r => r.data),
    refetchInterval: 15000,
  });

  const updateItem = useMutation({
    mutationFn: ({ itemId, body }: { itemId: string; body: object }) =>
      api.put(`/inventory/picking/${id}/items/${itemId}`, body),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["pick-list", id] }),
    onError: () => toast.error("Failed to update item"),
  });

  const updateList = useMutation({
    mutationFn: (body: object) => api.put(`/inventory/picking/${id}`, body),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["pick-list", id] });
      qc.invalidateQueries({ queryKey: ["pick-lists"] });
    },
  });

  const handlePick = (item: PickItem) => {
    updateItem.mutate({
      itemId: item.id,
      body: { quantity_picked: item.quantity_ordered, status: "picked" },
    });
    toast.success(`✅ ${item.product_name} picked!`);
  };

  const handlePartial = (item: PickItem) => {
    const qty = parseFloat(partialQty[item.id] || "0");
    if (!qty || qty <= 0) { toast.error("Enter a valid quantity"); return; }
    updateItem.mutate({
      itemId: item.id,
      body: { quantity_picked: qty, status: "partial" },
    });
    setExpandedItem(null);
    toast.success(`Partial pick recorded`);
  };

  const handleSkip = (item: PickItem) => {
    updateItem.mutate({
      itemId: item.id,
      body: { quantity_picked: 0, status: "skipped" },
    });
    toast("Item skipped", { icon: "⏭️" });
  };

  const handleComplete = async () => {
    setCompleting(true);
    await updateList.mutateAsync({ status: "completed" });
    setCompleting(false);
    toast.success("🎉 Pick list completed!");
    setTimeout(() => router.push("/inventory/picking"), 1200);
  };

  if (isLoading) return (
    <div className="flex items-center justify-center min-h-[60vh]">
      <Loader2 className="w-8 h-8 text-violet-500 animate-spin" />
    </div>
  );
  if (!pl) return (
    <div className="text-center py-20 text-gray-500">Pick list not found</div>
  );

  const pending = pl.items.filter(i => i.status === "pending");
  const done    = pl.items.filter(i => i.status !== "pending");
  const allDone = pl.items.length > 0 && pending.length === 0;
  const isCompleted = pl.status === "completed";

  return (
    <div className="max-w-lg mx-auto space-y-4 pb-32">
      {/* Header */}
      <div className="flex items-center gap-3 pt-1">
        <button onClick={() => router.push("/inventory/picking")}
          className="p-2 rounded-xl bg-white/[0.04] hover:bg-white/[0.08] text-gray-400">
          <ArrowLeft className="w-5 h-5" />
        </button>
        <div className="flex-1 min-w-0">
          <p className="text-xs font-mono text-violet-400 font-bold">{pl.pick_number}</p>
          <h1 className="text-lg font-bold text-white truncate">SO: {pl.sales_order_number}</h1>
        </div>
        <span className={`text-xs font-semibold px-3 py-1.5 rounded-full ${
          isCompleted ? "bg-green-500/20 text-green-400" :
          pl.status === "in_progress" ? "bg-blue-500/20 text-blue-400" :
          "bg-yellow-500/20 text-yellow-400"
        }`}>
          {pl.status.replace("_", " ")}
        </span>
      </div>

      {/* Info bar */}
      <div className="bg-[#0f172a] border border-white/[0.06] rounded-2xl p-4 space-y-1.5">
        <div className="flex items-center gap-2 text-sm text-gray-300">
          <span>👤</span><span>{pl.customer_name}</span>
        </div>
        {pl.warehouse_name && (
          <div className="flex items-center gap-2 text-sm text-gray-400">
            <Package className="w-3.5 h-3.5" /><span>{pl.warehouse_name}</span>
          </div>
        )}
        {pl.assigned_to && (
          <div className="text-xs text-gray-500">Picker: {pl.assigned_to}</div>
        )}
      </div>

      {/* Progress */}
      <div className="bg-[#0f172a] border border-white/[0.06] rounded-2xl p-4">
        <div className="flex items-center justify-between mb-2">
          <span className="text-sm font-semibold text-white">Progress</span>
          <span className="text-sm font-bold text-white">{pl.items_done}/{pl.items_total}</span>
        </div>
        <div className="h-3 bg-white/[0.06] rounded-full overflow-hidden">
          <div className="h-full rounded-full transition-all duration-700"
            style={{
              width: `${pl.progress_percent}%`,
              background: pl.progress_percent === 100 ? "#10b981" : "linear-gradient(90deg,#7c3aed,#6d28d9)"
            }} />
        </div>
        <p className="text-xs text-gray-500 mt-1.5">{pl.progress_percent}% complete</p>
      </div>

      {/* Completed banner */}
      {isCompleted && (
        <div className="bg-green-500/10 border border-green-500/20 rounded-2xl p-5 text-center">
          <Trophy className="w-10 h-10 text-green-400 mx-auto mb-2" />
          <p className="text-green-400 font-bold text-lg">Pick List Completed!</p>
          <p className="text-gray-400 text-sm mt-1">All items have been picked.</p>
        </div>
      )}

      {/* Pending items */}
      {!isCompleted && pending.length > 0 && (
        <div className="space-y-3">
          <p className="text-xs font-semibold text-gray-500 uppercase tracking-wider px-1">
            To Pick ({pending.length})
          </p>
          {pending.map(item => (
            <div key={item.id} className="bg-[#0f172a] border border-white/[0.06] rounded-2xl overflow-hidden">
              {/* Item header */}
              <div className="p-4">
                <div className="flex items-start gap-3">
                  <div className="w-10 h-10 rounded-xl bg-violet-500/10 flex items-center justify-center flex-shrink-0 mt-0.5">
                    <Package className="w-5 h-5 text-violet-400" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="font-semibold text-white text-sm leading-tight">{item.product_name}</p>
                    {item.sku && <p className="text-xs text-gray-500 mt-0.5 font-mono">SKU: {item.sku}</p>}
                    {item.location && (
                      <div className="flex items-center gap-1 mt-1">
                        <MapPin className="w-3 h-3 text-violet-400" />
                        <span className="text-xs text-violet-400 font-semibold">{item.location}</span>
                      </div>
                    )}
                  </div>
                  <div className="text-right flex-shrink-0">
                    <p className="text-2xl font-bold text-white">{item.quantity_ordered}</p>
                    <p className="text-xs text-gray-500">{item.unit}</p>
                  </div>
                </div>

                {/* Action buttons */}
                <div className="flex gap-2 mt-4">
                  <button onClick={() => handlePick(item)}
                    className="flex-1 flex items-center justify-center gap-2 py-3 rounded-xl font-bold text-white text-sm"
                    style={{ background: "linear-gradient(135deg,#10b981,#059669)" }}>
                    <CheckCircle2 className="w-4 h-4" /> Picked
                  </button>
                  <button
                    onClick={() => setExpandedItem(expandedItem === item.id ? null : item.id)}
                    className="px-3 py-3 rounded-xl bg-blue-500/10 border border-blue-500/20 text-blue-400">
                    {expandedItem === item.id ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                  </button>
                  <button onClick={() => handleSkip(item)}
                    className="px-3 py-3 rounded-xl bg-white/[0.04] border border-white/[0.08] text-gray-500">
                    <SkipForward className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Partial pick panel */}
              {expandedItem === item.id && (
                <div className="border-t border-white/[0.06] bg-white/[0.02] p-4">
                  <p className="text-xs font-semibold text-gray-400 mb-2">Partial Pick</p>
                  <div className="flex gap-2">
                    <input
                      type="number"
                      placeholder={`Max ${item.quantity_ordered}`}
                      value={partialQty[item.id] || ""}
                      onChange={e => setPartialQty(p => ({ ...p, [item.id]: e.target.value }))}
                      className="flex-1 bg-white/[0.04] border border-white/[0.08] text-white rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:border-violet-500/60"
                    />
                    <button onClick={() => handlePartial(item)}
                      className="px-4 py-2.5 rounded-xl bg-blue-600 text-white text-sm font-bold">
                      Save
                    </button>
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Done items */}
      {done.length > 0 && (
        <div className="space-y-2">
          <p className="text-xs font-semibold text-gray-500 uppercase tracking-wider px-1">
            Done ({done.length})
          </p>
          {done.map(item => (
            <div key={item.id}
              className="bg-[#0f172a] border border-white/[0.04] rounded-xl px-4 py-3 flex items-center gap-3 opacity-70">
              <div className={`w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0 ${STATUS_BG[item.status]}`}>
                {item.status === "picked"  && <CheckCircle2 className="w-4 h-4" />}
                {item.status === "partial" && <ChevronDown className="w-4 h-4" />}
                {item.status === "skipped" && <SkipForward className="w-4 h-4" />}
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium text-white truncate">{item.product_name}</p>
                <p className="text-xs text-gray-500">
                  {item.status === "picked"  ? `${item.quantity_ordered} ${item.unit} picked` :
                   item.status === "partial" ? `${item.quantity_picked}/${item.quantity_ordered} ${item.unit}` :
                   "skipped"}
                </p>
              </div>
              <span className={`text-xs font-semibold px-2.5 py-1 rounded-full ${STATUS_BG[item.status]}`}>
                {item.status}
              </span>
            </div>
          ))}
        </div>
      )}

      {/* Empty */}
      {pl.items.length === 0 && (
        <div className="text-center py-16 text-gray-500">
          <ClipboardList className="w-12 h-12 mx-auto mb-3 opacity-20" />
          <p className="text-sm">No items in this pick list</p>
        </div>
      )}

      {/* Complete button — sticky bottom */}
      {!isCompleted && allDone && (
        <div className="fixed bottom-0 left-0 right-0 p-4 bg-[#020817]/80 backdrop-blur-xl border-t border-white/[0.06]">
          <button onClick={handleComplete} disabled={completing}
            className="w-full max-w-lg mx-auto flex items-center justify-center gap-2 py-4 rounded-2xl text-white font-bold text-base disabled:opacity-70"
            style={{ background: "linear-gradient(135deg,#10b981,#059669)", display: "flex" }}>
            {completing ? <Loader2 className="w-5 h-5 animate-spin" /> : <Trophy className="w-5 h-5" />}
            Complete Pick List
          </button>
        </div>
      )}

      {/* In-progress complete early button */}
      {!isCompleted && !allDone && pl.status === "in_progress" && pending.length > 0 && (
        <div className="fixed bottom-0 left-0 right-0 p-4 bg-[#020817]/80 backdrop-blur-xl border-t border-white/[0.06]">
          <p className="text-center text-xs text-gray-500 mb-2">{pending.length} item(s) still pending</p>
        </div>
      )}
    </div>
  );
}
