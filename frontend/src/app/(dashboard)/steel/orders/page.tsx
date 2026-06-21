"use client";
import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api";
import toast from "react-hot-toast";
import { Plus, X, Trash2 } from "lucide-react";

interface SteelOrder { id: string; order_number: string; order_type: string; party_name: string; party_phone: string; order_date: string; total_weight_kg: number; total_amount: number; status: string; payment_status: string; }
interface Product { id: string; name: string; grade: string; size: string; unit: string; sale_price: number; cost_price: number; weight_per_unit: number; }
interface LineItem { product_id: string; product_name: string; grade: string; size: string; unit: string; quantity: number; weight_kg: number; unit_price: number; total_price: number; }

const STATUS_COLOR: Record<string,string> = { pending:"bg-yellow-500/20 text-yellow-400", confirmed:"bg-blue-500/20 text-blue-400", delivered:"bg-green-500/20 text-green-400", cancelled:"bg-red-500/20 text-red-400" };
const PAY_COLOR: Record<string,string> = { unpaid:"bg-red-500/20 text-red-400", partial:"bg-orange-500/20 text-orange-400", paid:"bg-green-500/20 text-green-400" };

export default function SteelOrdersPage() {
  const qc = useQueryClient();
  const [tab, setTab] = useState<"sale"|"purchase">("sale");
  const [showModal, setShowModal] = useState(false);
  const [orderType, setOrderType] = useState<"sale"|"purchase">("sale");
  const [party, setParty] = useState({ name:"", phone:"" });
  const [items, setItems] = useState<LineItem[]>([]);
  const [discount, setDiscount] = useState(0);
  const [notes, setNotes] = useState("");

  const { data: orders = [] } = useQuery<SteelOrder[]>({ queryKey: ["steel-orders", tab], queryFn: () => api.get(`/steel/orders?order_type=${tab}`).then(r => r.data) });
  const { data: products = [] } = useQuery<Product[]>({ queryKey: ["steel-products"], queryFn: () => api.get("/steel/products").then(r => r.data) });

  const subtotal = items.reduce((s, i) => s + i.total_price, 0);
  const totalWeight = items.reduce((s, i) => s + i.weight_kg, 0);
  const total = subtotal - discount;

  const addItem = () => setItems(p => [...p, { product_id:"", product_name:"", grade:"", size:"", unit:"kg", quantity:1, weight_kg:0, unit_price:0, total_price:0 }]);
  const updateItem = (idx: number, prod: Product, qty: number) => {
    const weight = (prod.weight_per_unit || 1) * qty;
    const price = (orderType === "sale" ? prod.sale_price : prod.cost_price) * qty;
    setItems(p => p.map((it, i) => i === idx ? { product_id: prod.id, product_name: prod.name, grade: prod.grade, size: prod.size, unit: prod.unit, quantity: qty, weight_kg: weight, unit_price: orderType==="sale"?prod.sale_price:prod.cost_price, total_price: price } : it));
  };

  const create = useMutation({
    mutationFn: () => api.post("/steel/orders", { order_type: orderType, party_name: party.name, party_phone: party.phone, order_date: new Date().toISOString().split("T")[0], items, discount, notes, subtotal, total_weight_kg: totalWeight, total_amount: total }),
    onSuccess: () => { toast.success("Order created!"); qc.invalidateQueries({ queryKey: ["steel-orders"] }); setShowModal(false); setItems([]); setParty({name:"",phone:""}); setDiscount(0); setNotes(""); },
    onError: () => toast.error("Failed")
  });

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div><h1 className="text-2xl font-bold text-white">Orders</h1><p className="text-gray-400 text-sm mt-1">Steel sales and purchases</p></div>
        <button onClick={() => { setOrderType(tab); setShowModal(true); }} className="flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold text-white" style={{ background: "linear-gradient(135deg,#7c3aed,#6d28d9)" }}><Plus className="w-4 h-4" /> New Order</button>
      </div>

      <div className="flex gap-2">
        {(["sale","purchase"] as const).map(t => (
          <button key={t} onClick={() => setTab(t)} className={`px-5 py-2 rounded-xl text-sm font-semibold transition-all ${tab===t?"bg-violet-600 text-white":"bg-white/[0.04] text-gray-400 hover:text-white"}`}>{t==="sale"?"Sales":"Purchases"}</button>
        ))}
      </div>

      <div className="bg-[#0f172a] rounded-2xl border border-white/[0.06] overflow-x-auto">
        <table className="w-full">
          <thead><tr className="border-b border-white/[0.06]">{["Order #","Party","Date","Weight (kg)","Amount","Status","Payment"].map(h=><th key={h} className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase whitespace-nowrap">{h}</th>)}</tr></thead>
          <tbody>{orders.map(o => (
            <tr key={o.id} className="border-b border-white/[0.04] hover:bg-white/[0.02]">
              <td className="px-4 py-3 text-xs font-mono text-violet-400">{o.order_number}</td>
              <td className="px-4 py-3 text-sm text-white">{o.party_name}</td>
              <td className="px-4 py-3 text-sm text-gray-400">{o.order_date}</td>
              <td className="px-4 py-3 text-sm text-gray-300">{o.total_weight_kg?.toLocaleString()} kg</td>
              <td className="px-4 py-3 text-sm font-semibold text-white">PKR {o.total_amount?.toLocaleString()}</td>
              <td className="px-4 py-3"><span className={`text-xs px-2 py-0.5 rounded-full ${STATUS_COLOR[o.status]||""}`}>{o.status}</span></td>
              <td className="px-4 py-3"><span className={`text-xs px-2 py-0.5 rounded-full ${PAY_COLOR[o.payment_status]||""}`}>{o.payment_status}</span></td>
            </tr>
          ))}</tbody>
        </table>
        {orders.length === 0 && <div className="text-center py-12 text-gray-500 text-sm">No {tab} orders yet</div>}
      </div>

      {showModal && (
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4">
          <div className="bg-[#0f172a] rounded-2xl border border-white/[0.08] w-full max-w-2xl p-6 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-5">
              <h2 className="text-lg font-bold text-white">New {orderType === "sale" ? "Sale" : "Purchase"} Order</h2>
              <button onClick={() => setShowModal(false)}><X className="w-5 h-5 text-gray-400" /></button>
            </div>
            <div className="flex gap-2 mb-4">
              {(["sale","purchase"] as const).map(t => <button key={t} onClick={()=>setOrderType(t)} className={`px-4 py-1.5 rounded-lg text-sm font-medium ${orderType===t?"bg-violet-600 text-white":"bg-white/[0.04] text-gray-400"}`}>{t==="sale"?"Sale":"Purchase"}</button>)}
            </div>
            <div className="grid grid-cols-2 gap-4 mb-4">
              <div><label className="block text-xs font-semibold text-gray-500 uppercase tracking-wider mb-1.5">Party Name</label><input value={party.name} onChange={e=>setParty(p=>({...p,name:e.target.value}))} className="w-full bg-white/[0.04] border border-white/[0.08] text-white rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:border-violet-500/60" /></div>
              <div><label className="block text-xs font-semibold text-gray-500 uppercase tracking-wider mb-1.5">Phone</label><input value={party.phone} onChange={e=>setParty(p=>({...p,phone:e.target.value}))} className="w-full bg-white/[0.04] border border-white/[0.08] text-white rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:border-violet-500/60" /></div>
            </div>
            <div className="space-y-2 mb-4">
              <div className="flex items-center justify-between"><p className="text-xs font-semibold text-gray-500 uppercase tracking-wider">Items</p><button onClick={addItem} className="text-xs text-violet-400 hover:text-violet-300 flex items-center gap-1"><Plus className="w-3 h-3"/>Add Item</button></div>
              {items.map((item, idx) => (
                <div key={idx} className="flex items-center gap-2 bg-white/[0.03] rounded-xl p-3">
                  <select onChange={e=>{const p=products.find(x=>x.id===e.target.value);if(p)updateItem(idx,p,item.quantity);}} value={item.product_id} className="flex-1 bg-white/[0.04] border border-white/[0.08] text-white rounded-lg px-2 py-1.5 text-xs focus:outline-none">
                    <option value="">Select product</option>
                    {products.map(p=><option key={p.id} value={p.id}>{p.name} — {p.grade} {p.size}</option>)}
                  </select>
                  <input type="number" value={item.quantity} min={1} onChange={e=>{const p=products.find(x=>x.id===item.product_id);if(p)updateItem(idx,p,parseFloat(e.target.value)||1);}} className="w-20 bg-white/[0.04] border border-white/[0.08] text-white rounded-lg px-2 py-1.5 text-xs focus:outline-none" placeholder="Qty"/>
                  <span className="text-xs text-gray-400 w-28 text-right">PKR {item.total_price?.toLocaleString()}</span>
                  <button onClick={()=>setItems(p=>p.filter((_,i)=>i!==idx))}><Trash2 className="w-3.5 h-3.5 text-red-400"/></button>
                </div>
              ))}
            </div>
            <div className="flex items-center justify-between bg-white/[0.03] rounded-xl p-4 mb-4">
              <div className="text-sm text-gray-400">Total Weight: <span className="text-white font-semibold">{totalWeight.toLocaleString()} kg</span></div>
              <div className="flex items-center gap-3">
                <div className="flex items-center gap-2"><label className="text-xs text-gray-500">Discount</label><input type="number" value={discount} onChange={e=>setDiscount(parseFloat(e.target.value)||0)} className="w-24 bg-white/[0.04] border border-white/[0.08] text-white rounded-lg px-2 py-1 text-xs focus:outline-none"/></div>
                <div className="text-sm font-bold text-white">Total: PKR {total.toLocaleString()}</div>
              </div>
            </div>
            <div className="flex gap-3">
              <button onClick={()=>setShowModal(false)} className="flex-1 py-2.5 rounded-xl border border-white/10 text-gray-400 text-sm">Cancel</button>
              <button onClick={()=>create.mutate()} disabled={create.isPending||!party.name||items.length===0} className="flex-1 py-2.5 rounded-xl text-sm font-bold text-white disabled:opacity-50" style={{background:"linear-gradient(135deg,#7c3aed,#6d28d9)"}}>{create.isPending?"Creating…":"Create Order"}</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
