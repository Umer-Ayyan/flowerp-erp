"use client";

import { useState, useEffect, useCallback } from "react";
import { motion } from "framer-motion";
import { api } from "@/lib/api";
import toast from "react-hot-toast";
import { FileText, Plus, Search, Download, Trash2, Upload } from "lucide-react";

interface Doc {
  id: string;
  name: string;
  document_type: string;
  shipment_ref?: string;
  reference_no?: string;
  file_url?: string;
  notes?: string;
  created_at: string;
}

const DOC_TYPE_LABELS: Record<string, string> = {
  bill_of_lading: "Bill of Lading",
  air_waybill: "Air Waybill",
  commercial_invoice: "Commercial Invoice",
  packing_list: "Packing List",
  certificate_of_origin: "Certificate of Origin",
  customs_declaration: "Customs Declaration",
  insurance_cert: "Insurance Certificate",
  phytosanitary: "Phytosanitary Certificate",
  other: "Other",
};

const DOC_TYPE_COLORS: Record<string, string> = {
  bill_of_lading: "#3b82f6",
  air_waybill: "#06b6d4",
  commercial_invoice: "#10b981",
  packing_list: "#f97316",
  certificate_of_origin: "#a855f7",
  customs_declaration: "#eab308",
  insurance_cert: "#ef4444",
  phytosanitary: "#22c55e",
  other: "#6b7280",
};

export default function DocumentsPage() {
  const [docs, setDocs]       = useState<Doc[]>([]);
  const [total, setTotal]     = useState(0);
  const [loading, setLoading] = useState(true);
  const [search, setSearch]   = useState("");
  const [typeFilter, setType] = useState("");
  const [showNew, setShowNew] = useState(false);

  const fetch = useCallback(async () => {
    setLoading(true);
    try {
      const params: Record<string, string> = { page: "1", page_size: "50" };
      if (typeFilter) params.document_type = typeFilter;
      const { data } = await api.get("/customs/documents", { params });
      let items = data.items as Doc[];
      if (search) {
        const q = search.toLowerCase();
        items = items.filter(d =>
          d.name.toLowerCase().includes(q) ||
          d.shipment_ref?.toLowerCase().includes(q) ||
          d.reference_no?.toLowerCase().includes(q)
        );
      }
      setDocs(items); setTotal(items.length);
    } catch { toast.error("Failed to load documents"); }
    finally { setLoading(false); }
  }, [typeFilter, search]);

  useEffect(() => { fetch(); }, [fetch]);

  const handleDelete = async (id: string) => {
    if (!confirm("Delete this document?")) return;
    await api.delete(`/customs/documents/${id}`);
    toast.success("Deleted"); fetch();
  };

  // Group by type
  const grouped = docs.reduce<Record<string, Doc[]>>((acc, d) => {
    const k = d.document_type;
    if (!acc[k]) acc[k] = [];
    acc[k].push(d);
    return acc;
  }, {});

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white flex items-center gap-2.5">
            <FileText className="w-6 h-6 text-violet-400" /> Documents
          </h1>
          <p className="text-gray-500 text-sm mt-0.5">Bills of Lading, AWBs, Invoices, Certificates & more</p>
        </div>
        <motion.button whileHover={{ scale: 1.03 }} whileTap={{ scale: 0.97 }}
          onClick={() => setShowNew(true)}
          className="flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold text-white"
          style={{ background: "linear-gradient(135deg, #a855f7, #7c3aed)" }}>
          <Plus className="w-4 h-4" /> Add Document
        </motion.button>
      </div>

      <div className="flex flex-wrap gap-3">
        <div className="flex items-center gap-2 bg-white/[0.04] border border-white/[0.08] rounded-xl px-3.5 py-2.5 flex-1 min-w-[200px]">
          <Search className="w-4 h-4 text-gray-600 shrink-0" />
          <input value={search} onChange={e => setSearch(e.target.value)}
            placeholder="Search by name, shipment ref…"
            className="bg-transparent text-white placeholder-gray-600 text-sm focus:outline-none w-full" />
        </div>
        <select value={typeFilter} onChange={e => setType(e.target.value)}
          className="bg-white/[0.04] border border-white/[0.08] text-gray-300 rounded-xl px-3.5 py-2.5 text-sm focus:outline-none">
          <option value="">All Types</option>
          {Object.entries(DOC_TYPE_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
      </div>

      {loading ? (
        <div className="flex justify-center py-16">
          <div className="w-8 h-8 border-2 border-violet-500 border-t-transparent rounded-full animate-spin" />
        </div>
      ) : docs.length === 0 ? (
        <div className="text-center py-16">
          <Upload className="w-12 h-12 mx-auto mb-3 opacity-20 text-gray-500" />
          <p className="text-gray-500">No documents yet</p>
          <p className="text-xs text-gray-600 mt-1">Add your first shipping document</p>
        </div>
      ) : (
        <div className="space-y-6">
          {Object.entries(grouped).map(([type, typeDocs]) => {
            const color = DOC_TYPE_COLORS[type] ?? "#6b7280";
            const label = DOC_TYPE_LABELS[type] ?? type;
            return (
              <div key={type}>
                <div className="flex items-center gap-2 mb-3">
                  <div className="w-2 h-2 rounded-full" style={{ background: color }} />
                  <h3 className="text-sm font-semibold text-gray-400">{label}</h3>
                  <span className="text-xs text-gray-600">({typeDocs.length})</span>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
                  {typeDocs.map(d => (
                    <motion.div key={d.id} whileHover={{ y: -1 }}
                      className="flex items-start gap-3 p-4 rounded-xl border border-white/[0.06]"
                      style={{ background: `${color}08`, borderColor: `${color}20` }}>
                      <div className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
                        style={{ background: `${color}20` }}>
                        <FileText className="w-4 h-4" style={{ color }} />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-semibold text-white truncate">{d.name}</p>
                        {d.reference_no && <p className="text-xs text-gray-500">Ref: {d.reference_no}</p>}
                        {d.shipment_ref && <p className="text-xs text-gray-500">SHP: {d.shipment_ref}</p>}
                        {d.notes && <p className="text-xs text-gray-600 mt-1 line-clamp-1">{d.notes}</p>}
                        <p className="text-[10px] text-gray-700 mt-1">
                          {new Date(d.created_at).toLocaleDateString()}
                        </p>
                      </div>
                      <div className="flex flex-col gap-1.5 shrink-0">
                        {d.file_url && (
                          <a href={d.file_url} target="_blank" rel="noreferrer"
                            className="p-1.5 rounded-lg hover:bg-white/10 text-gray-500 hover:text-white transition-colors">
                            <Download className="w-3.5 h-3.5" />
                          </a>
                        )}
                        <button onClick={() => handleDelete(d.id)}
                          className="p-1.5 rounded-lg hover:bg-red-500/10 text-gray-600 hover:text-red-400 transition-colors">
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </motion.div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {showNew && <AddDocumentModal onClose={() => setShowNew(false)} onSaved={fetch} />}
    </div>
  );
}

function AddDocumentModal({ onClose, onSaved }: { onClose: () => void; onSaved: () => void }) {
  const [loading, setLoading] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [dragOver, setDragOver] = useState(false);
  const [form, setForm] = useState({
    name: "", document_type: "bill_of_lading", shipment_ref: "",
    reference_no: "", notes: "",
  });
  const set = (k: string, v: string) => setForm(f => ({ ...f, [k]: v }));

  const handleFile = (f: File) => {
    setFile(f);
    if (!form.name) setForm(p => ({ ...p, name: f.name.replace(/\.[^.]+$/, "") }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name) { toast.error("Document name required"); return; }
    if (!file) { toast.error("Please select a file to upload"); return; }
    setLoading(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("name", form.name);
      fd.append("document_type", form.document_type);
      if (form.shipment_ref) fd.append("shipment_ref", form.shipment_ref);
      if (form.reference_no) fd.append("reference_no", form.reference_no);
      if (form.notes) fd.append("notes", form.notes);
      await api.post("/customs/documents/upload", fd, {
        headers: { "Content-Type": "multipart/form-data" },
      });
      toast.success("Document uploaded!");
      onSaved(); onClose();
    } catch (e: any) {
      toast.error(e?.response?.data?.detail || "Upload failed");
    } finally { setLoading(false); }
  };

  const INP = "w-full bg-white/[0.04] border border-white/[0.08] text-white placeholder-gray-600 rounded-xl px-3.5 py-2.5 text-sm focus:outline-none focus:border-violet-500/60 transition-all";
  const LBL = "block text-xs text-gray-500 uppercase tracking-wider mb-1.5";

  return (
    <div className="fixed inset-0 bg-black/70 backdrop-blur-sm flex items-center justify-center z-50 p-4">
      <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }}
        className="w-full max-w-lg rounded-2xl border border-white/[0.08] p-6"
        style={{ background: "linear-gradient(180deg, #12122a 0%, #0d0d20 100%)" }}>
        <div className="flex items-center justify-between mb-5">
          <h2 className="text-lg font-bold text-white">Upload Document</h2>
          <button onClick={onClose} className="text-gray-600 hover:text-white text-xl leading-none">×</button>
        </div>
        <form onSubmit={handleSubmit} className="space-y-4">

          {/* File Drop Zone */}
          <div
            onDragOver={e => { e.preventDefault(); setDragOver(true); }}
            onDragLeave={() => setDragOver(false)}
            onDrop={e => { e.preventDefault(); setDragOver(false); const f = e.dataTransfer.files[0]; if (f) handleFile(f); }}
            onClick={() => document.getElementById("doc-file-input")?.click()}
            className={`border-2 border-dashed rounded-xl p-6 text-center cursor-pointer transition-all ${
              dragOver ? "border-violet-500 bg-violet-500/10" :
              file ? "border-emerald-500/50 bg-emerald-500/5" :
              "border-white/10 hover:border-violet-500/40"
            }`}>
            <input id="doc-file-input" type="file" className="hidden"
              accept=".pdf,.doc,.docx,.xls,.xlsx,.jpg,.jpeg,.png,.zip"
              onChange={e => { const f = e.target.files?.[0]; if (f) handleFile(f); }} />
            {file ? (
              <div className="flex items-center justify-center gap-2">
                <FileText className="w-5 h-5 text-emerald-400" />
                <span className="text-emerald-400 text-sm font-medium">{file.name}</span>
                <span className="text-gray-600 text-xs">({(file.size / 1024 / 1024).toFixed(1)} MB)</span>
              </div>
            ) : (
              <>
                <Upload className="w-8 h-8 text-gray-600 mx-auto mb-2" />
                <p className="text-gray-400 text-sm">Drag & drop or click to upload</p>
                <p className="text-gray-600 text-xs mt-1">PDF, Word, Excel, Images — max 20MB</p>
              </>
            )}
          </div>

          <div>
            <label className={LBL}>Document Name *</label>
            <input value={form.name} onChange={e => set("name", e.target.value)} placeholder="e.g. BL-2024-001" className={INP} required />
          </div>
          <div>
            <label className={LBL}>Document Type *</label>
            <select value={form.document_type} onChange={e => set("document_type", e.target.value)}
              className="w-full bg-white/[0.04] border border-white/[0.08] text-gray-300 rounded-xl px-3.5 py-2.5 text-sm focus:outline-none">
              {Object.entries(DOC_TYPE_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={LBL}>Shipment Ref</label>
              <input value={form.shipment_ref} onChange={e => set("shipment_ref", e.target.value)} placeholder="SHP-XXXX" className={INP} />
            </div>
            <div>
              <label className={LBL}>Reference No</label>
              <input value={form.reference_no} onChange={e => set("reference_no", e.target.value)} className={INP} />
            </div>
          </div>
          <div>
            <label className={LBL}>Notes</label>
            <textarea value={form.notes} onChange={e => set("notes", e.target.value)} rows={2} className={`${INP} resize-none`} />
          </div>
          <div className="flex gap-3 pt-1">
            <button type="button" onClick={onClose} className="flex-1 py-2.5 rounded-xl border border-white/10 text-gray-400 hover:text-white text-sm">Cancel</button>
            <button type="submit" disabled={loading}
              className="flex-1 py-2.5 rounded-xl text-sm font-semibold text-white disabled:opacity-60"
              style={{ background: "linear-gradient(135deg, #a855f7, #7c3aed)" }}>
              {loading ? "Adding…" : "Add Document"}
            </button>
          </div>
        </form>
      </motion.div>
    </div>
  );
}
