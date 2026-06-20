"use client";
import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { PageHeader } from "@/components/ui/PageHeader";
import { Modal } from "@/components/ui/Modal";
import { Plus, Search, FileCheck, Ship, DollarSign, X, ChevronDown } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { FormField, Input, Select, Textarea } from "@/components/ui/FormField";

interface Order {
  id: string;
  indent_number: string;
  buyer_name: string;
  principal_id: string;
  order_date: string;
  expected_shipment: string;
  status: string;
  commission_rate: number;
  commission_status: string;
  currency: string;
  total_value: number;
  commission_amount: number;
  shipping_terms: string;
  notes: string;
}

interface Principal { id: string; name: string; commission_rate: number; currency: string; }

const STATUS_STYLES: Record<string, string> = {
  draft: "bg-gray-500/15 text-gray-400",
  confirmed: "bg-blue-500/15 text-blue-400",
  in_progress: "bg-yellow-500/15 text-yellow-400",
  shipped: "bg-purple-500/15 text-purple-400",
  completed: "bg-green-500/15 text-green-400",
  cancelled: "bg-red-500/15 text-red-400",
};

const STATUSES = ["draft","confirmed","in_progress","shipped","completed","cancelled"];
const SHIPPING_TERMS = ["FOB","CIF","CFR","EXW","DDP","DAP"];

const EMPTY_ITEM = { description: "", quantity: 1, unit: "PCS", unit_price: 0 };

export default function IndentOrdersPage() {
  const [orders, setOrders] = useState<Order[]>([]);
  const [total, setTotal] = useState(0);
  const [principals, setPrincipals] = useState<Principal[]>([]);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    principal_id: "", buyer_name: "", buyer_email: "", buyer_phone: "",
    currency: "USD", exchange_rate: 1, commission_rate: 5,
    shipping_terms: "FOB", port_of_loading: "", port_of_discharge: "",
    order_date: new Date().toISOString().split("T")[0],
    expected_shipment: "", notes: "",
    items: [{ ...EMPTY_ITEM }],
  });

  const load = async () => {
    const params = new URLSearchParams({ search, page_size: "50" });
    if (statusFilter) params.set("status", statusFilter);
    const r = await api.get(`/indenting/orders?${params}`).then(r => r.data);
    setOrders(r.items || []);
    setTotal(r.total || 0);
  };

  useEffect(() => { load(); }, [search, statusFilter]);
  useEffect(() => {
    api.get("/indenting/principals?page_size=100").then(r => setPrincipals(r.data?.items || [])).catch(() => {});
  }, []);

  const f = (k: string, v: unknown) => setForm(p => ({ ...p, [k]: v }));
  const fi = (idx: number, k: string, v: unknown) => setForm(p => {
    const items = [...p.items];
    items[idx] = { ...items[idx], [k]: v };
    return { ...p, items };
  });

  const onPrincipal = (pid: string) => {
    const p = principals.find(x => x.id === pid);
    if (p) { f("principal_id", pid); f("commission_rate", p.commission_rate); f("currency", p.currency); }
    else f("principal_id", pid);
  };

  const save = async () => {
    setSaving(true);
    try {
      await api.post("/indenting/orders", {
        ...form,
        items: form.items.filter(i => i.description).map(i => ({
          ...i,
          quantity: parseFloat(String(i.quantity)),
          unit_price: parseFloat(String(i.unit_price)),
        })),
      });
      setOpen(false);
      load();
    } finally { setSaving(false); }
  };

  const updateStatus = async (id: string, status: string) => {
    await api.put(`/indenting/orders/${id}/status`, { status }).then(r => r.data);
    load();
  };

  return (
    <div className="p-6 space-y-6">
      <PageHeader
        title="Indent Orders"
        subtitle={`${total} orders total`}
        actions={
          <Button onClick={() => setOpen(true)} size="sm">
            <Plus className="w-4 h-4 mr-1" /> New Indent
          </Button>
        }
      />

      {/* Filters */}
      <div className="flex flex-wrap gap-3">
        <div className="relative flex-1 min-w-[200px] max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500" />
          <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search buyer / indent#..."
            className="w-full pl-9 pr-4 py-2.5 bg-white/[0.03] border border-white/10 rounded-xl text-sm text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-violet-500" />
        </div>
        <select value={statusFilter} onChange={e => setStatusFilter(e.target.value)}
          className="px-3 py-2.5 bg-white/[0.03] border border-white/10 rounded-xl text-sm text-gray-400 focus:outline-none focus:ring-2 focus:ring-violet-500">
          <option value="">All Statuses</option>
          {STATUSES.map(s => <option key={s} value={s}>{s.replace("_"," ").toUpperCase()}</option>)}
        </select>
      </div>

      {/* Table */}
      <div className="bg-white/[0.03] border border-white/10 rounded-2xl overflow-hidden">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-white/10">
              {["Indent #", "Buyer", "Date", "Shipment", "Value", "Commission", "Status", "Actions"].map(h => (
                <th key={h} className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide">{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {orders.map(o => (
              <tr key={o.id} className="border-b border-white/5 hover:bg-white/[0.02]">
                <td className="px-4 py-3 font-mono text-violet-300 font-medium">{o.indent_number}</td>
                <td className="px-4 py-3 font-medium text-white">{o.buyer_name}</td>
                <td className="px-4 py-3 text-gray-400">{o.order_date || "—"}</td>
                <td className="px-4 py-3 text-gray-400">{o.expected_shipment || "—"}</td>
                <td className="px-4 py-3 text-white">{o.currency} {o.total_value.toLocaleString()}</td>
                <td className="px-4 py-3">
                  <div className="text-green-400 font-medium">${o.commission_amount.toLocaleString()}</div>
                  <div className="text-xs text-gray-500">{o.commission_rate}% · {o.commission_status}</div>
                </td>
                <td className="px-4 py-3">
                  <select value={o.status} onChange={e => updateStatus(o.id, e.target.value)}
                    className={`text-xs font-semibold px-2 py-1 rounded-full border-0 cursor-pointer ${STATUS_STYLES[o.status] || ""}`}>
                    {STATUSES.map(s => <option key={s} value={s}>{s.replace("_"," ").toUpperCase()}</option>)}
                  </select>
                </td>
                <td className="px-4 py-3">
                  <button className="text-xs text-gray-400 hover:text-white transition-colors">View</button>
                </td>
              </tr>
            ))}
            {orders.length === 0 && (
              <tr><td colSpan={8} className="px-4 py-12 text-center text-gray-500">No indent orders yet</td></tr>
            )}
          </tbody>
        </table>
      </div>

      {/* New Order Modal */}
      <Modal open={open} onClose={() => setOpen(false)} title="New Indent Order">
        <div className="space-y-4 max-h-[70vh] overflow-y-auto pr-1">
          <div className="grid grid-cols-2 gap-4">
            <FormField label="Principal" required>
              <Select value={form.principal_id} onChange={e => onPrincipal(e.target.value)}
                options={[{ value: "", label: "Select principal..." }, ...principals.map(p => ({ value: p.id, label: p.name }))]} />
            </FormField>
            <FormField label="Buyer Name" required>
              <Input value={form.buyer_name} onChange={e => f("buyer_name", e.target.value)} />
            </FormField>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <FormField label="Buyer Email">
              <Input type="email" value={form.buyer_email} onChange={e => f("buyer_email", e.target.value)} />
            </FormField>
            <FormField label="Buyer Phone">
              <Input value={form.buyer_phone} onChange={e => f("buyer_phone", e.target.value)} />
            </FormField>
          </div>
          <div className="grid grid-cols-3 gap-4">
            <FormField label="Order Date">
              <Input type="date" value={form.order_date} onChange={e => f("order_date", e.target.value)} />
            </FormField>
            <FormField label="Expected Shipment">
              <Input type="date" value={form.expected_shipment} onChange={e => f("expected_shipment", e.target.value)} />
            </FormField>
            <FormField label="Commission %">
              <Input type="number" value={form.commission_rate} onChange={e => f("commission_rate", parseFloat(e.target.value))} min={0} step={0.5} />
            </FormField>
          </div>
          <div className="grid grid-cols-3 gap-4">
            <FormField label="Currency">
              <Select value={form.currency} onChange={e => f("currency", e.target.value)}
                options={["USD","EUR","GBP","AED","CNY"].map(c => ({ value: c, label: c }))} />
            </FormField>
            <FormField label="Shipping Terms">
              <Select value={form.shipping_terms} onChange={e => f("shipping_terms", e.target.value)}
                options={SHIPPING_TERMS.map(t => ({ value: t, label: t }))} />
            </FormField>
            <FormField label="Exchange Rate">
              <Input type="number" value={form.exchange_rate} onChange={e => f("exchange_rate", parseFloat(e.target.value))} min={0} step={0.01} />
            </FormField>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <FormField label="Port of Loading">
              <Input value={form.port_of_loading} onChange={e => f("port_of_loading", e.target.value)} placeholder="e.g. Shanghai" />
            </FormField>
            <FormField label="Port of Discharge">
              <Input value={form.port_of_discharge} onChange={e => f("port_of_discharge", e.target.value)} placeholder="e.g. Karachi" />
            </FormField>
          </div>

          {/* Items */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <p className="text-xs font-semibold text-gray-400 uppercase tracking-wide">Items</p>
              <button onClick={() => f("items", [...form.items, { ...EMPTY_ITEM }])}
                className="text-xs text-violet-400 hover:text-violet-300 transition-colors">+ Add Item</button>
            </div>
            <div className="space-y-2">
              {form.items.map((item, idx) => (
                <div key={idx} className="flex gap-2 items-start">
                  <div className="flex-1">
                    <Input value={item.description} onChange={e => fi(idx, "description", e.target.value)} placeholder="Description" />
                  </div>
                  <div className="w-20">
                    <Input type="number" value={item.quantity} onChange={e => fi(idx, "quantity", e.target.value)} placeholder="Qty" />
                  </div>
                  <div className="w-16">
                    <Input value={item.unit} onChange={e => fi(idx, "unit", e.target.value)} placeholder="Unit" />
                  </div>
                  <div className="w-24">
                    <Input type="number" value={item.unit_price} onChange={e => fi(idx, "unit_price", e.target.value)} placeholder="Price" />
                  </div>
                  {form.items.length > 1 && (
                    <button onClick={() => f("items", form.items.filter((_, i) => i !== idx))}
                      className="p-2 hover:bg-red-500/10 rounded-lg text-gray-500 hover:text-red-400 transition-colors mt-0.5">
                      <X className="w-4 h-4" />
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>

          <FormField label="Notes">
            <Textarea value={form.notes} onChange={e => f("notes", e.target.value)} />
          </FormField>

          <div className="flex justify-end gap-3 pt-2">
            <Button variant="ghost" onClick={() => setOpen(false)}>Cancel</Button>
            <Button onClick={save} disabled={saving || !form.principal_id || !form.buyer_name}>
              {saving ? "Creating..." : "Create Indent"}
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
