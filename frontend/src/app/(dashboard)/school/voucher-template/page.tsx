"use client";
import { useState, useRef, useCallback } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api";
import toast from "react-hot-toast";
import {
  Upload, Save, Trash2, Plus, X, MapPin, FileText,
  Eye, ChevronDown, ChevronUp, Loader2, CheckCircle2, Settings
} from "lucide-react";

// ── Available fields that can be placed on the voucher ──────────────────────
const AVAILABLE_FIELDS = [
  { key: "voucher_no",    label: "Voucher No",     example: "FV-001-Jan-2025" },
  { key: "student_name", label: "Student Name",    example: "Ahmed Ali" },
  { key: "father_name",  label: "Father Name",     example: "Muhammad Ali" },
  { key: "class_section",label: "Class & Section", example: "8-B" },
  { key: "roll_no",      label: "Roll No",         example: "25" },
  { key: "month",        label: "Month",           example: "January 2025" },
  { key: "due_date",     label: "Due Date",        example: "15-Jan-2025" },
  { key: "total_amount", label: "Total Amount",    example: "PKR 7,000" },
  { key: "fine",         label: "Fine",            example: "PKR 0" },
  { key: "copy_label",   label: "Copy Label",      example: "School Copy" },
  { key: "fee_item_1_label",  label: "Fee Item 1 Label",  example: "Tuition Fee" },
  { key: "fee_item_1_amount", label: "Fee Item 1 Amount", example: "PKR 5,000" },
  { key: "fee_item_2_label",  label: "Fee Item 2 Label",  example: "Transport" },
  { key: "fee_item_2_amount", label: "Fee Item 2 Amount", example: "PKR 2,000" },
  { key: "fee_item_3_label",  label: "Fee Item 3 Label",  example: "Library Fee" },
  { key: "fee_item_3_amount", label: "Fee Item 3 Amount", example: "PKR 500" },
];

const FIELD_COLORS: Record<string, string> = {
  voucher_no: "#a78bfa", student_name: "#34d399", father_name: "#34d399",
  class_section: "#60a5fa", roll_no: "#60a5fa", month: "#f59e0b",
  due_date: "#f59e0b", total_amount: "#f87171", fine: "#f87171",
  copy_label: "#e879f9",
};
const fieldColor = (k: string) =>
  FIELD_COLORS[k] || (k.startsWith("fee_item") ? "#94a3b8" : "#94a3b8");

interface FieldMapping {
  x: number; y: number; font_size: number; bold: boolean; color: string;
}
interface Template {
  id: string; name: string; is_active: boolean;
  image_width: number; image_height: number;
  copy_labels: string[]; field_mappings: Record<string, FieldMapping>;
  notes: string | null; image_data: string | null;
}

export default function VoucherTemplatePage() {
  const qc = useQueryClient();

  // ── State ─────────────────────────────────────────────────────────────────
  const [activeTab, setActiveTab] = useState<"list" | "editor">("list");
  const [editingId, setEditingId] = useState<string | null>(null);

  // Editor state
  const [tplName, setTplName] = useState("Main Fee Voucher");
  const [copyLabels, setCopyLabels] = useState(["School Copy", "Bank Copy", "Parent Copy"]);
  const [mappings, setMappings] = useState<Record<string, FieldMapping>>({});
  const [imageData, setImageData] = useState<string | null>(null);
  const [imgW, setImgW] = useState(0);
  const [imgH, setImgH] = useState(0);
  const [selectedField, setSelectedField] = useState<string | null>(null);
  const [placingField, setPlacingField] = useState<string | null>(null);
  const [selectedMarker, setSelectedMarker] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);

  const imgRef = useRef<HTMLImageElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  // ── Queries ───────────────────────────────────────────────────────────────
  const { data: templates = [], isLoading } = useQuery<any[]>({
    queryKey: ["voucher-templates"],
    queryFn: () => api.get("/school/voucher-templates").then(r => r.data),
  });

  const loadTemplate = async (id: string) => {
    const r = await api.get(`/school/voucher-templates/${id}`);
    const t: Template = r.data;
    setEditingId(id);
    setTplName(t.name);
    setCopyLabels(t.copy_labels || ["School Copy", "Bank Copy", "Parent Copy"]);
    setMappings(t.field_mappings || {});
    setImageData(t.image_data);
    setImgW(t.image_width || 0);
    setImgH(t.image_height || 0);
    setActiveTab("editor");
  };

  const deleteMut = useMutation({
    mutationFn: (id: string) => api.delete(`/school/voucher-templates/${id}`),
    onSuccess: () => { toast.success("Template deleted"); qc.invalidateQueries({ queryKey: ["voucher-templates"] }); },
  });

  // ── Upload image ──────────────────────────────────────────────────────────
  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("name", tplName || file.name);
      const r = await api.post("/school/voucher-templates/upload-image", fd, {
        headers: { "Content-Type": "multipart/form-data" },
      });
      setEditingId(r.data.id);
      setImageData(r.data.image_data);
      setImgW(r.data.image_width);
      setImgH(r.data.image_height);
      setMappings({});
      toast.success("Template uploaded! Now click on the image to place fields.");
      qc.invalidateQueries({ queryKey: ["voucher-templates"] });
    } catch {
      toast.error("Upload failed");
    } finally {
      setUploading(false);
    }
  };

  // ── Click on image to place field ─────────────────────────────────────────
  const handleImageClick = useCallback((e: React.MouseEvent<HTMLImageElement>) => {
    if (!placingField) return;
    const rect = imgRef.current!.getBoundingClientRect();
    const xPct = (e.clientX - rect.left) / rect.width;
    const yPct = (e.clientY - rect.top) / rect.height;
    setMappings(prev => ({
      ...prev,
      [placingField]: {
        x: Math.round(xPct * 10000) / 10000,
        y: Math.round(yPct * 10000) / 10000,
        font_size: 14,
        bold: false,
        color: "#000000",
      },
    }));
    toast.success(`"${AVAILABLE_FIELDS.find(f => f.key === placingField)?.label}" placed!`);
    setPlacingField(null);
  }, [placingField]);

  // ── Save mappings ─────────────────────────────────────────────────────────
  const handleSave = async () => {
    if (!editingId) { toast.error("Upload a template image first"); return; }
    setSaving(true);
    try {
      await api.put(`/school/voucher-templates/${editingId}/mappings`, {
        name: tplName,
        field_mappings: mappings,
        copy_labels: copyLabels,
      });
      toast.success("Template saved!");
      qc.invalidateQueries({ queryKey: ["voucher-templates"] });
    } catch {
      toast.error("Save failed");
    } finally {
      setSaving(false);
    }
  };

  const removeField = (key: string) => {
    setMappings(prev => { const n = { ...prev }; delete n[key]; return n; });
    if (selectedMarker === key) setSelectedMarker(null);
  };

  const updateFieldProp = (key: string, prop: keyof FieldMapping, val: any) => {
    setMappings(prev => ({ ...prev, [key]: { ...prev[key], [prop]: val } }));
  };

  const placedKeys = Object.keys(mappings);
  const unplacedFields = AVAILABLE_FIELDS.filter(f => !placedKeys.includes(f.key));

  // ── Render ────────────────────────────────────────────────────────────────
  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white">Fee Voucher Templates</h1>
          <p className="text-gray-400 text-sm mt-1">Upload your school's challan design and map the data fields</p>
        </div>
        <button onClick={() => { setEditingId(null); setImageData(null); setMappings({}); setTplName("Main Fee Voucher"); setActiveTab("editor"); }}
          className="flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold text-white"
          style={{ background: "linear-gradient(135deg,#7c3aed,#6d28d9)" }}>
          <Plus className="w-4 h-4" /> New Template
        </button>
      </div>

      {/* Tabs */}
      <div className="flex gap-2 border-b border-white/[0.06] pb-0">
        {(["list", "editor"] as const).map(t => (
          <button key={t} onClick={() => setActiveTab(t)}
            className={`px-4 py-2 text-sm font-semibold border-b-2 transition-colors ${
              activeTab === t ? "border-violet-500 text-violet-400" : "border-transparent text-gray-500 hover:text-gray-300"
            }`}>
            {t === "list" ? "All Templates" : editingId ? "Edit Template" : "New Template"}
          </button>
        ))}
      </div>

      {/* ── LIST TAB ── */}
      {activeTab === "list" && (
        <div>
          {isLoading ? (
            <div className="flex justify-center py-20"><Loader2 className="w-8 h-8 text-violet-500 animate-spin" /></div>
          ) : templates.length === 0 ? (
            <div className="text-center py-20 text-gray-500">
              <FileText className="w-14 h-14 mx-auto mb-3 opacity-20" />
              <p className="text-sm">No templates yet</p>
              <p className="text-xs mt-1">Click "New Template" to upload your school's voucher design</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {templates.map((t: any) => (
                <div key={t.id} className="bg-[#0f172a] border border-white/[0.06] rounded-2xl p-5 hover:border-violet-500/30 transition-all">
                  <div className="flex items-start justify-between mb-3">
                    <div>
                      <p className="font-semibold text-white">{t.name}</p>
                      <p className="text-xs text-gray-500 mt-0.5">{t.field_count} fields mapped</p>
                    </div>
                    <span className={`text-xs px-2 py-1 rounded-full ${t.is_active ? "bg-green-500/20 text-green-400" : "bg-gray-500/20 text-gray-400"}`}>
                      {t.is_active ? "Active" : "Inactive"}
                    </span>
                  </div>
                  <div className="flex items-center gap-1 mb-4 flex-wrap">
                    {(t.copy_labels || []).map((l: string) => (
                      <span key={l} className="text-xs bg-violet-500/10 text-violet-400 px-2 py-0.5 rounded-full">{l}</span>
                    ))}
                  </div>
                  <div className="flex gap-2">
                    <button onClick={() => loadTemplate(t.id)}
                      className="flex-1 flex items-center justify-center gap-1.5 py-2 rounded-xl bg-violet-600/20 border border-violet-500/20 text-violet-400 text-sm font-semibold hover:bg-violet-600/30 transition-colors">
                      <Settings className="w-3.5 h-3.5" /> Edit
                    </button>
                    <button onClick={() => deleteMut.mutate(t.id)}
                      className="p-2 rounded-xl bg-red-500/10 border border-red-500/20 text-red-400 hover:bg-red-500/20 transition-colors">
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ── EDITOR TAB ── */}
      {activeTab === "editor" && (
        <div className="space-y-5">
          {/* Template name + copy labels */}
          <div className="bg-[#0f172a] border border-white/[0.06] rounded-2xl p-5">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wider mb-1.5">Template Name</label>
                <input value={tplName} onChange={e => setTplName(e.target.value)}
                  className="w-full bg-white/[0.04] border border-white/[0.08] text-white rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:border-violet-500/60" />
              </div>
              <div>
                <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wider mb-1.5">Copy Labels (3)</label>
                <div className="flex gap-2">
                  {copyLabels.map((l, i) => (
                    <input key={i} value={l} onChange={e => {
                      const n = [...copyLabels]; n[i] = e.target.value; setCopyLabels(n);
                    }} className="flex-1 bg-white/[0.04] border border-white/[0.08] text-white rounded-xl px-2 py-2 text-xs focus:outline-none focus:border-violet-500/60" />
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* Upload + Mapper */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">

            {/* Left — field list */}
            <div className="bg-[#0f172a] border border-white/[0.06] rounded-2xl p-4 space-y-2 lg:max-h-[700px] lg:overflow-y-auto">
              <p className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-3">Available Fields</p>
              <p className="text-xs text-gray-500 mb-3">Click a field, then click on your voucher image to place it.</p>

              {AVAILABLE_FIELDS.map(f => {
                const placed = !!mappings[f.key];
                const isPlacing = placingField === f.key;
                return (
                  <button key={f.key}
                    onClick={() => { setPlacingField(isPlacing ? null : f.key); setSelectedMarker(null); }}
                    className={`w-full text-left px-3 py-2.5 rounded-xl border text-sm transition-all ${
                      isPlacing ? "border-violet-500 bg-violet-500/10" :
                      placed ? "border-green-500/20 bg-green-500/5" :
                      "border-white/[0.06] bg-white/[0.02] hover:border-white/10"
                    }`}>
                    <div className="flex items-center justify-between">
                      <span className="font-medium" style={{ color: fieldColor(f.key) }}>{f.label}</span>
                      {placed ? <CheckCircle2 className="w-3.5 h-3.5 text-green-400" /> : null}
                      {isPlacing ? <span className="text-xs text-violet-400 animate-pulse">Click image →</span> : null}
                    </div>
                    <p className="text-xs text-gray-600 mt-0.5">{f.example}</p>
                  </button>
                );
              })}

              {/* Placed fields settings */}
              {placedKeys.length > 0 && (
                <div className="pt-4 border-t border-white/[0.06]">
                  <p className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-3">Placed Fields</p>
                  {placedKeys.map(key => {
                    const f = AVAILABLE_FIELDS.find(ff => ff.key === key);
                    const m = mappings[key];
                    const open = selectedMarker === key;
                    return (
                      <div key={key} className="mb-2 rounded-xl border border-white/[0.06] overflow-hidden">
                        <button className="w-full flex items-center justify-between px-3 py-2 hover:bg-white/[0.03]"
                          onClick={() => setSelectedMarker(open ? null : key)}>
                          <span className="text-xs font-medium" style={{ color: fieldColor(key) }}>
                            {f?.label || key}
                          </span>
                          <div className="flex items-center gap-2">
                            <button onClick={e => { e.stopPropagation(); removeField(key); }}
                              className="text-red-400 hover:text-red-300">
                              <X className="w-3.5 h-3.5" />
                            </button>
                            {open ? <ChevronUp className="w-3.5 h-3.5 text-gray-500" /> : <ChevronDown className="w-3.5 h-3.5 text-gray-500" />}
                          </div>
                        </button>
                        {open && (
                          <div className="px-3 pb-3 space-y-2 bg-white/[0.02]">
                            <div className="flex gap-2 items-center">
                              <label className="text-xs text-gray-500 w-16">Font size</label>
                              <input type="number" min={8} max={48} value={m.font_size}
                                onChange={e => updateFieldProp(key, "font_size", parseInt(e.target.value))}
                                className="w-16 bg-white/[0.04] border border-white/[0.08] text-white rounded px-2 py-1 text-xs" />
                            </div>
                            <div className="flex gap-2 items-center">
                              <label className="text-xs text-gray-500 w-16">Color</label>
                              <input type="color" value={m.color}
                                onChange={e => updateFieldProp(key, "color", e.target.value)}
                                className="w-8 h-7 rounded cursor-pointer bg-transparent border-0" />
                            </div>
                            <div className="flex gap-2 items-center">
                              <label className="text-xs text-gray-500 w-16">Bold</label>
                              <input type="checkbox" checked={m.bold}
                                onChange={e => updateFieldProp(key, "bold", e.target.checked)}
                                className="w-4 h-4 accent-violet-500" />
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Right — image canvas */}
            <div className="lg:col-span-2 bg-[#0f172a] border border-white/[0.06] rounded-2xl p-4">
              {!imageData ? (
                <div
                  onClick={() => fileRef.current?.click()}
                  className="flex flex-col items-center justify-center border-2 border-dashed border-white/10 rounded-xl min-h-[400px] cursor-pointer hover:border-violet-500/40 transition-colors">
                  {uploading ? (
                    <Loader2 className="w-10 h-10 text-violet-500 animate-spin mb-3" />
                  ) : (
                    <>
                      <Upload className="w-12 h-12 text-gray-600 mb-3" />
                      <p className="text-gray-400 font-semibold">Upload your voucher design</p>
                      <p className="text-gray-600 text-sm mt-1">PNG, JPG — scan your existing challan or take a photo</p>
                      <p className="text-gray-700 text-xs mt-3">High resolution recommended (300 DPI+)</p>
                    </>
                  )}
                  <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={handleFileUpload} />
                </div>
              ) : (
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <p className="text-xs text-gray-500">
                      {placingField
                        ? <span className="text-violet-400 animate-pulse font-semibold">
                            ← Select field first, then click on image to place
                          </span>
                        : `${placedKeys.length} fields placed — select a field from left to place more`
                      }
                    </p>
                    <button onClick={() => fileRef.current?.click()}
                      className="text-xs text-gray-500 hover:text-gray-300 flex items-center gap-1">
                      <Upload className="w-3 h-3" /> Replace image
                    </button>
                    <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={handleFileUpload} />
                  </div>

                  {/* Image with markers overlay */}
                  <div className="relative inline-block w-full">
                    <img
                      ref={imgRef}
                      src={imageData}
                      alt="Voucher template"
                      onClick={handleImageClick}
                      className={`w-full rounded-xl border border-white/[0.08] select-none ${
                        placingField ? "cursor-crosshair ring-2 ring-violet-500/50" : "cursor-default"
                      }`}
                      draggable={false}
                    />
                    {/* Field markers */}
                    {placedKeys.map(key => {
                      const m = mappings[key];
                      const f = AVAILABLE_FIELDS.find(ff => ff.key === key);
                      return (
                        <div key={key}
                          style={{
                            position: "absolute",
                            left: `${m.x * 100}%`,
                            top: `${m.y * 100}%`,
                            transform: "translate(-50%, -50%)",
                          }}
                          onClick={e => { e.stopPropagation(); setSelectedMarker(key === selectedMarker ? null : key); }}
                          className="cursor-pointer group">
                          <div className="relative">
                            <div className="w-2.5 h-2.5 rounded-full border-2 border-white shadow-lg"
                              style={{ background: fieldColor(key) }} />
                            <div className={`absolute left-3 top-1/2 -translate-y-1/2 whitespace-nowrap text-xs font-bold px-1.5 py-0.5 rounded shadow-lg pointer-events-none
                              ${selectedMarker === key ? "opacity-100" : "opacity-0 group-hover:opacity-100"} transition-opacity`}
                              style={{ background: fieldColor(key) + "ee", color: "#000" }}>
                              {f?.label || key}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Save button */}
          <div className="flex justify-end gap-3">
            <button onClick={() => setActiveTab("list")}
              className="px-5 py-2.5 rounded-xl border border-white/10 text-gray-400 text-sm">
              Cancel
            </button>
            <button onClick={handleSave} disabled={saving || !editingId}
              className="flex items-center gap-2 px-6 py-2.5 rounded-xl text-sm font-bold text-white disabled:opacity-50"
              style={{ background: "linear-gradient(135deg,#7c3aed,#6d28d9)" }}>
              {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
              Save Template
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
