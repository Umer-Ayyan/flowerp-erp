"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import { api } from "@/lib/api";
import toast from "react-hot-toast";
import Link from "next/link";
import { Briefcase, ArrowLeft, Save, Plus, Trash2 } from "lucide-react";

interface Charge {
  description: string;
  sell: number;
  buy: number;
  currency: string;
}

export default function NewJobPage() {
  const router = useRouter();
  const [saving, setSaving] = useState(false);
  const [charges, setCharges] = useState<Charge[]>([]);
  const [form, setForm] = useState({
    job_type: "import",
    mode: "sea",
    status: "draft",
    customer_name: "",
    shipper_name: "",
    consignee_name: "",
    agent_name: "",
    carrier: "",
    origin_port: "",
    destination_port: "",
    etd: "",
    eta: "",
    shipment_ref: "",
    declaration_no: "",
    quotation_ref: "",
    incoterms: "",
    notes: "",
    currency: "USD",
    selling_total: "",
    buying_total: "",
    assigned_to: "",
  });

  const f = (k: string, v: string) => setForm(p => ({ ...p, [k]: v }));

  const addCharge = () => setCharges(p => [...p, { description: "", sell: 0, buy: 0, currency: "USD" }]);
  const removeCharge = (i: number) => setCharges(p => p.filter((_, idx) => idx !== i));
  const updateCharge = (i: number, k: keyof Charge, v: string | number) =>
    setCharges(p => p.map((c, idx) => idx === i ? { ...c, [k]: v } : c));

  // Auto-calc totals from charges
  const chargesSellTotal = charges.reduce((a, c) => a + (Number(c.sell) || 0), 0);
  const chargesBuyTotal  = charges.reduce((a, c) => a + (Number(c.buy) || 0), 0);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload: Record<string, unknown> = { ...form };
      // Use charges-derived totals if charges present, else manual
      if (charges.length > 0) {
        payload.selling_total = chargesSellTotal;
        payload.buying_total  = chargesBuyTotal;
      } else {
        payload.selling_total = form.selling_total ? Number(form.selling_total) : undefined;
        payload.buying_total  = form.buying_total  ? Number(form.buying_total)  : undefined;
      }
      if (charges.length > 0) payload.charges = charges;
      // Remove empty strings
      Object.keys(payload).forEach(k => { if (payload[k] === "") delete payload[k]; });

      const { data } = await api.post("/jobs", payload);
      toast.success(`Job ${data.job_no} created`);
      router.push(`/jobs/${data.id}`);
    } catch (err: unknown) {
      const e = err as { response?: { data?: { detail?: string } } };
      toast.error(e?.response?.data?.detail || "Failed to create job");
    } finally {
      setSaving(false);
    }
  };

  const sellTotal = charges.length > 0 ? chargesSellTotal : Number(form.selling_total) || 0;
  const buyTotal  = charges.length > 0 ? chargesBuyTotal  : Number(form.buying_total)  || 0;
  const profit    = sellTotal - buyTotal;

  return (
    <div className="p-6 max-w-5xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex items-center gap-4">
        <Link href="/jobs">
          <button className="p-2 rounded-xl border border-white/[0.08] text-gray-400 hover:text-white">
            <ArrowLeft className="w-4 h-4" />
          </button>
        </Link>
        <div>
          <h1 className="text-2xl font-bold text-white flex items-center gap-2.5">
            <Briefcase className="w-6 h-6 text-violet-400" /> New Job Order
          </h1>
          <p className="text-gray-500 text-sm mt-0.5">Create a new freight job dossier</p>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Job Type + Mode + Status */}
        <Section title="Job Classification">
          <div className="grid grid-cols-3 gap-4">
            <Field label="Job Type">
              <select value={form.job_type} onChange={e => f("job_type", e.target.value)} className={SEL}>
                <option value="import">Import</option>
                <option value="export">Export</option>
                <option value="transit">Transit</option>
                <option value="local">Local</option>
              </select>
            </Field>
            <Field label="Mode">
              <select value={form.mode} onChange={e => f("mode", e.target.value)} className={SEL}>
                <option value="sea">Sea</option>
                <option value="air">Air</option>
                <option value="land">Land</option>
                <option value="multimodal">Multimodal</option>
              </select>
            </Field>
            <Field label="Status">
              <select value={form.status} onChange={e => f("status", e.target.value)} className={SEL}>
                <option value="draft">Draft</option>
                <option value="confirmed">Confirmed</option>
                <option value="in_progress">In Progress</option>
                <option value="at_customs">At Customs</option>
                <option value="completed">Completed</option>
                <option value="cancelled">Cancelled</option>
              </select>
            </Field>
          </div>
        </Section>

        {/* Parties */}
        <Section title="Parties">
          <div className="grid grid-cols-2 gap-4">
            <Field label="Customer Name"><input value={form.customer_name} onChange={e => f("customer_name", e.target.value)} className={INP} placeholder="Billing customer" /></Field>
            <Field label="Assigned To"><input value={form.assigned_to} onChange={e => f("assigned_to", e.target.value)} className={INP} placeholder="Staff member" /></Field>
            <Field label="Shipper"><input value={form.shipper_name} onChange={e => f("shipper_name", e.target.value)} className={INP} placeholder="Shipper / exporter" /></Field>
            <Field label="Consignee"><input value={form.consignee_name} onChange={e => f("consignee_name", e.target.value)} className={INP} placeholder="Consignee / importer" /></Field>
            <Field label="Agent / Overseas Agent"><input value={form.agent_name} onChange={e => f("agent_name", e.target.value)} className={INP} placeholder="Overseas agent name" /></Field>
            <Field label="Carrier / Airline"><input value={form.carrier} onChange={e => f("carrier", e.target.value)} className={INP} placeholder="MSC, Maersk, Emirates..." /></Field>
          </div>
        </Section>

        {/* Route */}
        <Section title="Route & Dates">
          <div className="grid grid-cols-2 gap-4">
            <Field label="Origin Port / Airport"><input value={form.origin_port} onChange={e => f("origin_port", e.target.value)} className={INP} placeholder="e.g. PKKHI, DXB" /></Field>
            <Field label="Destination Port / Airport"><input value={form.destination_port} onChange={e => f("destination_port", e.target.value)} className={INP} placeholder="e.g. USLAX, LHR" /></Field>
            <Field label="ETD (Departure)"><input type="date" value={form.etd} onChange={e => f("etd", e.target.value)} className={INP} /></Field>
            <Field label="ETA (Arrival)"><input type="date" value={form.eta} onChange={e => f("eta", e.target.value)} className={INP} /></Field>
            <Field label="Incoterms"><input value={form.incoterms} onChange={e => f("incoterms", e.target.value)} className={INP} placeholder="FOB, CIF, EXW..." /></Field>
          </div>
        </Section>

        {/* References */}
        <Section title="References">
          <div className="grid grid-cols-3 gap-4">
            <Field label="Shipment Ref / BL / AWB"><input value={form.shipment_ref} onChange={e => f("shipment_ref", e.target.value)} className={INP} placeholder="BL or AWB number" /></Field>
            <Field label="Declaration No"><input value={form.declaration_no} onChange={e => f("declaration_no", e.target.value)} className={INP} placeholder="Customs declaration ref" /></Field>
            <Field label="Quotation Ref"><input value={form.quotation_ref} onChange={e => f("quotation_ref", e.target.value)} className={INP} placeholder="Quote reference" /></Field>
          </div>
        </Section>

        {/* Charges */}
        <Section title="Charge Lines">
          <div className="space-y-3">
            {charges.map((c, i) => (
              <div key={i} className="grid grid-cols-12 gap-2 items-center">
                <input value={c.description} onChange={e => updateCharge(i, "description", e.target.value)}
                  className={`${INP} col-span-5`} placeholder="Description (e.g. Ocean Freight)" />
                <input type="number" value={c.sell || ""} onChange={e => updateCharge(i, "sell", Number(e.target.value))}
                  className={`${INP} col-span-2`} placeholder="Sell" />
                <input type="number" value={c.buy || ""} onChange={e => updateCharge(i, "buy", Number(e.target.value))}
                  className={`${INP} col-span-2`} placeholder="Buy" />
                <select value={c.currency} onChange={e => updateCharge(i, "currency", e.target.value)} className={`${SEL} col-span-2`}>
                  <option>USD</option><option>EUR</option><option>GBP</option><option>PKR</option><option>AED</option>
                </select>
                <button type="button" onClick={() => removeCharge(i)} className="col-span-1 text-red-400 hover:text-red-300 flex justify-center">
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
            <div className="grid grid-cols-12 gap-2 text-xs text-gray-500 px-1">
              <span className="col-span-5"></span>
              <span className="col-span-2 text-right pr-2">Sell: <span className="text-white font-semibold">${chargesSellTotal.toLocaleString()}</span></span>
              <span className="col-span-2 text-right pr-2">Buy: <span className="text-white font-semibold">${chargesBuyTotal.toLocaleString()}</span></span>
            </div>
            <button type="button" onClick={addCharge}
              className="flex items-center gap-1.5 text-sm text-violet-400 hover:text-violet-300 mt-1">
              <Plus className="w-3.5 h-3.5" /> Add Charge Line
            </button>
          </div>
        </Section>

        {/* Financials (manual override if no charge lines) */}
        {charges.length === 0 && (
          <Section title="Financials">
            <div className="grid grid-cols-3 gap-4">
              <Field label="Currency">
                <select value={form.currency} onChange={e => f("currency", e.target.value)} className={SEL}>
                  <option>USD</option><option>EUR</option><option>GBP</option><option>PKR</option><option>AED</option>
                </select>
              </Field>
              <Field label="Selling Total">
                <input type="number" step="0.01" value={form.selling_total} onChange={e => f("selling_total", e.target.value)} className={INP} placeholder="0.00" />
              </Field>
              <Field label="Buying Total (Cost)">
                <input type="number" step="0.01" value={form.buying_total} onChange={e => f("buying_total", e.target.value)} className={INP} placeholder="0.00" />
              </Field>
            </div>
          </Section>
        )}

        {/* Profit preview */}
        {(sellTotal > 0 || buyTotal > 0) && (
          <div className="rounded-2xl border p-4 flex items-center justify-between"
            style={{ borderColor: profit >= 0 ? "#10b98140" : "#ef444440", background: profit >= 0 ? "#10b98108" : "#ef444408" }}>
            <div className="text-sm text-gray-400">Profit Preview</div>
            <div className={`text-xl font-bold ${profit >= 0 ? "text-emerald-400" : "text-red-400"}`}>
              {profit >= 0 ? "+" : ""}${profit.toLocaleString()}
            </div>
          </div>
        )}

        {/* Notes */}
        <Section title="Notes">
          <textarea value={form.notes} onChange={e => f("notes", e.target.value)}
            rows={3} className={`${INP} w-full`} placeholder="Internal notes, special instructions..." />
        </Section>

        {/* Actions */}
        <div className="flex gap-3">
          <motion.button type="submit" disabled={saving} whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.98 }}
            className="flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold text-white disabled:opacity-50"
            style={{ background: "linear-gradient(135deg, #7c3aed, #6d28d9)" }}>
            <Save className="w-4 h-4" /> {saving ? "Creating…" : "Create Job"}
          </motion.button>
          <Link href="/jobs">
            <button type="button" className="px-5 py-2.5 rounded-xl text-sm text-gray-400 border border-white/[0.08] hover:bg-white/5">
              Cancel
            </button>
          </Link>
        </div>
      </form>
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="rounded-2xl border border-white/[0.07] p-5 space-y-4" style={{ background: "rgba(255,255,255,0.02)" }}>
      <h3 className="text-sm font-semibold text-gray-400 uppercase tracking-wider">{title}</h3>
      {children}
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="space-y-1.5">
      <label className="text-xs text-gray-500">{label}</label>
      {children}
    </div>
  );
}

const INP = "w-full bg-white/[0.04] border border-white/[0.08] text-white placeholder-gray-600 rounded-xl px-3.5 py-2.5 text-sm focus:outline-none focus:border-violet-500/50";
const SEL = "w-full bg-white/[0.04] border border-white/[0.08] text-gray-300 rounded-xl px-3.5 py-2.5 text-sm focus:outline-none";
