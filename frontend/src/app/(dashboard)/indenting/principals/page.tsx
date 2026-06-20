"use client";
import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { PageHeader } from "@/components/ui/PageHeader";
import { Modal } from "@/components/ui/Modal";
import { Building2, Plus, Search, Edit2, Trash2, Globe } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { FormField, Input, Select, Textarea } from "@/components/ui/FormField";

interface Principal {
  id: string;
  name: string;
  country: string;
  contact_person: string;
  email: string;
  phone: string;
  commission_rate: number;
  currency: string;
  payment_terms: string;
  notes: string;
  is_active: boolean;
}

const CURRENCIES = [
  { value: "USD", label: "USD" },
  { value: "EUR", label: "EUR" },
  { value: "GBP", label: "GBP" },
  { value: "AED", label: "AED" },
  { value: "SAR", label: "SAR" },
  { value: "CNY", label: "CNY" },
];

const EMPTY = { name: "", country: "", contact_person: "", email: "", phone: "", commission_rate: 5, currency: "USD", payment_terms: "", notes: "" };

export default function PrincipalsPage() {
  const [items, setItems] = useState<Principal[]>([]);
  const [total, setTotal] = useState(0);
  const [search, setSearch] = useState("");
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Principal | null>(null);
  const [form, setForm] = useState<typeof EMPTY>(EMPTY);
  const [saving, setSaving] = useState(false);

  const load = async () => {
    const r = await api.get(`/indenting/principals?search=${search}&page_size=50`).then(r => r.data);
    setItems(r.items || []);
    setTotal(r.total || 0);
  };

  useEffect(() => { load(); }, [search]);

  const openNew = () => { setEditing(null); setForm(EMPTY); setOpen(true); };
  const openEdit = (p: Principal) => { setEditing(p); setForm({ name: p.name, country: p.country, contact_person: p.contact_person, email: p.email, phone: p.phone, commission_rate: p.commission_rate, currency: p.currency, payment_terms: p.payment_terms, notes: p.notes }); setOpen(true); };

  const save = async () => {
    setSaving(true);
    try {
      if (editing) await api.put(`/indenting/principals/${editing.id}`, form).then(r => r.data);
      else await api.post("/indenting/principals", form).then(r => r.data);
      setOpen(false);
      load();
    } finally { setSaving(false); }
  };

  const del = async (id: string) => {
    if (!confirm("Delete this principal?")) return;
    await api.delete(`/indenting/principals/${id}`);
    load();
  };

  const f = (k: keyof typeof EMPTY, v: string | number) => setForm(p => ({ ...p, [k]: v }));

  return (
    <div className="p-6 space-y-6">
      <PageHeader
        title="Principals"
        subtitle={`${total} foreign principals registered`}
        actions={
          <Button onClick={openNew} size="sm">
            <Plus className="w-4 h-4 mr-1" /> Add Principal
          </Button>
        }
      />

      {/* Search */}
      <div className="relative max-w-sm">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500" />
        <input value={search} onChange={e => setSearch(e.target.value)}
          placeholder="Search principals..."
          className="w-full pl-9 pr-4 py-2.5 bg-white/[0.03] border border-white/10 rounded-xl text-sm text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-violet-500" />
      </div>

      {/* Table */}
      <div className="bg-white/[0.03] border border-white/10 rounded-2xl overflow-hidden">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-white/10">
              {["Name", "Country", "Contact", "Commission %", "Currency", "Actions"].map(h => (
                <th key={h} className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide">{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {items.map(p => (
              <tr key={p.id} className="border-b border-white/5 hover:bg-white/[0.02]">
                <td className="px-4 py-3">
                  <div className="flex items-center gap-2">
                    <div className="w-8 h-8 rounded-lg bg-violet-500/15 flex items-center justify-center">
                      <Building2 className="w-4 h-4 text-violet-400" />
                    </div>
                    <span className="font-medium text-white">{p.name}</span>
                  </div>
                </td>
                <td className="px-4 py-3 text-gray-400">{p.country || "—"}</td>
                <td className="px-4 py-3">
                  <div className="text-gray-300">{p.contact_person || "—"}</div>
                  {p.email && <div className="text-xs text-gray-500">{p.email}</div>}
                </td>
                <td className="px-4 py-3">
                  <span className="bg-green-500/15 text-green-400 text-xs font-semibold px-2 py-0.5 rounded-full">
                    {p.commission_rate}%
                  </span>
                </td>
                <td className="px-4 py-3 text-gray-400">{p.currency}</td>
                <td className="px-4 py-3">
                  <div className="flex items-center gap-2">
                    <button onClick={() => openEdit(p)} className="p-1.5 hover:bg-white/10 rounded-lg text-gray-400 hover:text-white transition-colors">
                      <Edit2 className="w-3.5 h-3.5" />
                    </button>
                    <button onClick={() => del(p.id)} className="p-1.5 hover:bg-red-500/10 rounded-lg text-gray-400 hover:text-red-400 transition-colors">
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </td>
              </tr>
            ))}
            {items.length === 0 && (
              <tr><td colSpan={6} className="px-4 py-12 text-center text-gray-500">No principals found</td></tr>
            )}
          </tbody>
        </table>
      </div>

      <Modal open={open} onClose={() => setOpen(false)} title={editing ? "Edit Principal" : "Add Principal"}>
        <div className="space-y-4">
          <FormField label="Principal Name" required>
            <Input value={form.name} onChange={e => f("name", e.target.value)} placeholder="e.g. ABC International Ltd" />
          </FormField>
          <div className="grid grid-cols-2 gap-4">
            <FormField label="Country">
              <Input value={form.country} onChange={e => f("country", e.target.value)} placeholder="e.g. China" />
            </FormField>
            <FormField label="Currency">
              <Select value={form.currency} onChange={e => f("currency", e.target.value)}
                options={CURRENCIES} />
            </FormField>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <FormField label="Contact Person">
              <Input value={form.contact_person} onChange={e => f("contact_person", e.target.value)} />
            </FormField>
            <FormField label="Commission Rate (%)">
              <Input type="number" value={form.commission_rate} onChange={e => f("commission_rate", parseFloat(e.target.value))} min={0} max={100} step={0.5} />
            </FormField>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <FormField label="Email">
              <Input type="email" value={form.email} onChange={e => f("email", e.target.value)} />
            </FormField>
            <FormField label="Phone">
              <Input value={form.phone} onChange={e => f("phone", e.target.value)} />
            </FormField>
          </div>
          <FormField label="Payment Terms">
            <Input value={form.payment_terms} onChange={e => f("payment_terms", e.target.value)} placeholder="e.g. 30% advance, 70% LC at sight" />
          </FormField>
          <FormField label="Notes">
            <Textarea value={form.notes} onChange={e => f("notes", e.target.value)} />
          </FormField>
          <div className="flex justify-end gap-3 pt-2">
            <Button variant="ghost" onClick={() => setOpen(false)}>Cancel</Button>
            <Button onClick={save} disabled={saving || !form.name}>
              {saving ? "Saving..." : editing ? "Update" : "Add Principal"}
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
