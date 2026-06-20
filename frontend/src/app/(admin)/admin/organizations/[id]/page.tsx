"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { api } from "@/lib/api";
import { motion } from "framer-motion";
import Link from "next/link";
import toast from "react-hot-toast";
import {
  ArrowLeft, Building2, Users, Warehouse, ShoppingCart, FileText,
  Clock, CheckCircle, XCircle, AlertTriangle, Edit3, Save, X,
  Shield, Lock, Unlock, Trash2, RefreshCw, CalendarPlus, ExternalLink, Zap,
  Mail, Phone, Globe, CreditCard,
} from "lucide-react";

interface OrgDetail {
  id: string; name: string; slug: string; email: string; phone?: string;
  address?: string; city?: string; country?: string; currency?: string;
  timezone?: string; tax_number?: string;
  plan: string; status: string; is_demo: boolean;
  max_users: number; max_warehouses: number;
  trial_ends_at?: string; trial_days_left: number; is_trial_expired: boolean;
  created_at?: string;
  stats: { user_count: number; warehouse_count: number; order_count: number; invoice_count: number };
  users: {
    id: string; email: string; full_name: string; status: string;
    is_superuser: boolean; last_login_at?: string; created_at?: string;
  }[];
}

const PLANS = ["trial", "starter", "growth", "enterprise"];
const STATUSES = ["active", "trial", "suspended"];
const USER_STATUSES = ["active", "inactive", "locked"];

const STATUS_COLORS: Record<string, string> = {
  active: "text-emerald-400 bg-emerald-500/10 border-emerald-500/20",
  trial: "text-amber-400 bg-amber-500/10 border-amber-500/20",
  suspended: "text-red-400 bg-red-500/10 border-red-500/20",
  invited: "text-blue-400 bg-blue-500/10 border-blue-500/20",
  inactive: "text-gray-400 bg-gray-500/10 border-gray-500/20",
  locked: "text-red-400 bg-red-500/10 border-red-500/20",
};

function Badge({ label, colorClass }: { label: string; colorClass: string }) {
  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded-lg text-xs font-semibold border ${colorClass}`}>
      {label}
    </span>
  );
}

function timeAgo(iso?: string) {
  if (!iso) return "Never";
  const diff = (Date.now() - new Date(iso).getTime()) / 1000;
  if (diff < 60) return "Just now";
  if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
  if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
  if (diff < 86400 * 30) return `${Math.floor(diff / 86400)}d ago`;
  return new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}

export default function OrgDetailPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const [org, setOrg] = useState<OrgDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [editData, setEditData] = useState<Partial<OrgDetail>>({});
  const [extendDays, setExtendDays] = useState(7);
  const [showExtend, setShowExtend] = useState(false);
  const [showDelete, setShowDelete] = useState(false);
  const [resetUserId, setResetUserId] = useState<string | null>(null);
  const [resetPassword, setResetPassword] = useState("");

  const load = async () => {
    setLoading(true);
    try {
      const { data } = await api.get(`/auth/superadmin/organizations/${id}`);
      setOrg(data);
      setEditData({
        name: data.name, email: data.email, phone: data.phone,
        city: data.city, country: data.country, currency: data.currency,
        max_users: data.max_users, max_warehouses: data.max_warehouses,
        plan: data.plan, status: data.status, tax_number: data.tax_number,
      });
    } catch { toast.error("Failed to load organization"); }
    setLoading(false);
  };

  useEffect(() => { load(); }, [id]);

  const save = async () => {
    setSaving(true);
    try {
      await api.patch(`/auth/superadmin/organizations/${id}`, editData);
      toast.success("Organization updated");
      setEditing(false);
      await load();
    } catch { toast.error("Failed to update"); }
    setSaving(false);
  };

  const suspend = async () => {
    try {
      await api.post(`/auth/superadmin/organizations/${id}/suspend`);
      toast.success("Organization suspended");
      await load();
    } catch { toast.error("Failed to suspend"); }
  };

  const activate = async () => {
    try {
      await api.post(`/auth/superadmin/organizations/${id}/activate`);
      toast.success("Organization activated");
      await load();
    } catch { toast.error("Failed to activate"); }
  };

  const extendTrial = async () => {
    try {
      await api.post(`/auth/superadmin/organizations/${id}/extend-trial`, { days: extendDays });
      toast.success(`Trial extended by ${extendDays} days`);
      setShowExtend(false);
      await load();
    } catch { toast.error("Failed to extend trial"); }
  };

  const deleteOrg = async () => {
    try {
      await api.delete(`/auth/superadmin/organizations/${id}`);
      toast.success("Organization deleted");
      router.push("/admin/organizations");
    } catch { toast.error("Failed to delete"); }
  };

  const updateUserStatus = async (userId: string, status: string) => {
    try {
      await api.patch(`/auth/superadmin/organizations/${id}/users/${userId}/status`, { status });
      toast.success(`User ${status}`);
      await load();
    } catch { toast.error("Failed to update user"); }
  };

  const doResetPassword = async () => {
    if (!resetUserId || resetPassword.length < 8) { toast.error("Min 8 characters"); return; }
    try {
      await api.post(`/auth/superadmin/organizations/${id}/users/${resetUserId}/reset-password`, { password: resetPassword });
      toast.success("Password reset successfully");
      setResetUserId(null);
      setResetPassword("");
    } catch { toast.error("Failed to reset password"); }
  };

  if (loading) return (
    <div className="flex items-center justify-center h-full">
      <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-violet-500" />
    </div>
  );
  if (!org) return <div className="p-8 text-gray-500">Organization not found.</div>;

  return (
    <div className="p-6 max-w-6xl mx-auto space-y-6">
      {/* Back + Header */}
      <div className="flex items-start justify-between gap-4">
        <div className="flex items-start gap-4">
          <Link href="/admin/organizations" className="mt-1 text-gray-500 hover:text-gray-300 transition-colors">
            <ArrowLeft className="w-5 h-5" />
          </Link>
          <div>
            <div className="flex items-center gap-3 flex-wrap">
              <h1 className="text-2xl font-extrabold text-white">{org.name}</h1>
              <Badge label={org.plan.charAt(0).toUpperCase() + org.plan.slice(1)}
                colorClass="text-violet-400 bg-violet-500/10 border-violet-500/20" />
              <Badge label={org.status.charAt(0).toUpperCase() + org.status.slice(1)}
                colorClass={STATUS_COLORS[org.status]} />
              {org.is_trial_expired && org.plan === "trial" && (
                <Badge label="Trial Expired" colorClass="text-red-400 bg-red-500/10 border-red-500/20" />
              )}
            </div>
            <p className="text-gray-500 text-sm mt-1">{org.slug} · {org.email} · Created {timeAgo(org.created_at)}</p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {org.plan === "trial" && (
            <button onClick={() => setShowExtend(true)}
              className="flex items-center gap-2 px-3 py-2 rounded-xl bg-amber-500/10 border border-amber-500/20 text-amber-400 text-sm hover:bg-amber-500/20 transition-all">
              <CalendarPlus className="w-4 h-4" /> Extend Trial
            </button>
          )}
          {org.status === "suspended" ? (
            <button onClick={activate}
              className="flex items-center gap-2 px-3 py-2 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-sm hover:bg-emerald-500/20 transition-all">
              <Unlock className="w-4 h-4" /> Activate
            </button>
          ) : (
            <button onClick={suspend}
              className="flex items-center gap-2 px-3 py-2 rounded-xl bg-orange-500/10 border border-orange-500/20 text-orange-400 text-sm hover:bg-orange-500/20 transition-all">
              <Lock className="w-4 h-4" /> Suspend
            </button>
          )}
          <Link href={`/admin/organizations/${id}/features`}
            className="flex items-center gap-2 px-3 py-2 rounded-xl bg-amber-500/10 border border-amber-500/20 text-amber-400 text-sm hover:bg-amber-500/20 transition-all">
            <Zap className="w-4 h-4" /> Features
          </Link>
          <button onClick={() => setEditing(!editing)}
            className="flex items-center gap-2 px-3 py-2 rounded-xl bg-violet-500/10 border border-violet-500/20 text-violet-400 text-sm hover:bg-violet-500/20 transition-all">
            <Edit3 className="w-4 h-4" /> {editing ? "Cancel" : "Edit"}
          </button>
          <button onClick={() => setShowDelete(true)}
            className="flex items-center gap-2 px-3 py-2 rounded-xl bg-red-500/10 border border-red-500/20 text-red-400 text-sm hover:bg-red-500/20 transition-all">
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        {[
          { label: "Users", value: `${org.stats.user_count} / ${org.max_users}`, icon: Users, color: "text-blue-400 bg-blue-500/10 border-blue-500/20" },
          { label: "Warehouses", value: `${org.stats.warehouse_count} / ${org.max_warehouses}`, icon: Warehouse, color: "text-violet-400 bg-violet-500/10 border-violet-500/20" },
          { label: "Sales Orders", value: org.stats.order_count, icon: ShoppingCart, color: "text-emerald-400 bg-emerald-500/10 border-emerald-500/20" },
          { label: "Invoices", value: org.stats.invoice_count, icon: FileText, color: "text-orange-400 bg-orange-500/10 border-orange-500/20" },
        ].map(({ label, value, icon: Icon, color }) => (
          <div key={label} className="rounded-2xl border border-white/8 bg-white/[0.025] p-4">
            <div className={`w-9 h-9 rounded-xl border flex items-center justify-center mb-3 ${color}`}>
              <Icon className="w-4 h-4" />
            </div>
            <p className="text-xl font-extrabold text-white">{value}</p>
            <p className="text-xs text-gray-500 mt-0.5">{label}</p>
          </div>
        ))}
      </div>

      <div className="grid lg:grid-cols-2 gap-6">
        {/* Profile / Edit */}
        <div className="rounded-2xl border border-white/8 bg-white/[0.025] p-6">
          <div className="flex items-center justify-between mb-5">
            <h2 className="font-bold text-white">Organization Profile</h2>
            {editing && (
              <button onClick={save} disabled={saving}
                className="flex items-center gap-2 px-4 py-2 rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-sm font-semibold transition-all disabled:opacity-60">
                <Save className="w-3.5 h-3.5" /> {saving ? "Saving..." : "Save Changes"}
              </button>
            )}
          </div>

          <div className="space-y-4">
            {[
              { label: "Company Name", key: "name", icon: Building2 },
              { label: "Email", key: "email", icon: Mail },
              { label: "Phone", key: "phone", icon: Phone },
              { label: "City", key: "city", icon: Globe },
              { label: "Country", key: "country", icon: Globe },
              { label: "Currency", key: "currency", icon: CreditCard },
              { label: "Tax Number", key: "tax_number", icon: FileText },
            ].map(({ label, key, icon: Icon }) => (
              <div key={key} className="flex items-center gap-3">
                <Icon className="w-4 h-4 text-gray-600 shrink-0" />
                <div className="flex-1">
                  <p className="text-xs text-gray-600 mb-1">{label}</p>
                  {editing ? (
                    <input
                      value={(editData as any)[key] || ""}
                      onChange={e => setEditData(d => ({ ...d, [key]: e.target.value }))}
                      className="w-full px-3 py-1.5 rounded-lg bg-white/5 border border-white/10 text-sm text-white focus:outline-none focus:border-violet-500/50"
                    />
                  ) : (
                    <p className="text-sm text-white">{(org as any)[key] || <span className="text-gray-600">—</span>}</p>
                  )}
                </div>
              </div>
            ))}

            {/* Plan & Status */}
            <div className="grid grid-cols-2 gap-4 pt-2 border-t border-white/5">
              <div>
                <p className="text-xs text-gray-600 mb-1">Plan</p>
                {editing ? (
                  <select value={editData.plan || ""} onChange={e => setEditData(d => ({ ...d, plan: e.target.value }))}
                    className="w-full px-3 py-1.5 rounded-lg bg-white/5 border border-white/10 text-sm text-white focus:outline-none focus:border-violet-500/50">
                    {PLANS.map(p => <option key={p} value={p}>{p.charAt(0).toUpperCase() + p.slice(1)}</option>)}
                  </select>
                ) : <Badge label={org.plan} colorClass="text-violet-400 bg-violet-500/10 border-violet-500/20" />}
              </div>
              <div>
                <p className="text-xs text-gray-600 mb-1">Status</p>
                {editing ? (
                  <select value={editData.status || ""} onChange={e => setEditData(d => ({ ...d, status: e.target.value }))}
                    className="w-full px-3 py-1.5 rounded-lg bg-white/5 border border-white/10 text-sm text-white focus:outline-none focus:border-violet-500/50">
                    {STATUSES.map(s => <option key={s} value={s}>{s.charAt(0).toUpperCase() + s.slice(1)}</option>)}
                  </select>
                ) : <Badge label={org.status} colorClass={STATUS_COLORS[org.status]} />}
              </div>
              <div>
                <p className="text-xs text-gray-600 mb-1">Max Users</p>
                {editing ? (
                  <input type="number" value={editData.max_users || 5} onChange={e => setEditData(d => ({ ...d, max_users: +e.target.value }))}
                    className="w-full px-3 py-1.5 rounded-lg bg-white/5 border border-white/10 text-sm text-white focus:outline-none focus:border-violet-500/50" />
                ) : <p className="text-sm text-white">{org.max_users}</p>}
              </div>
              <div>
                <p className="text-xs text-gray-600 mb-1">Max Warehouses</p>
                {editing ? (
                  <input type="number" value={editData.max_warehouses || 2} onChange={e => setEditData(d => ({ ...d, max_warehouses: +e.target.value }))}
                    className="w-full px-3 py-1.5 rounded-lg bg-white/5 border border-white/10 text-sm text-white focus:outline-none focus:border-violet-500/50" />
                ) : <p className="text-sm text-white">{org.max_warehouses}</p>}
              </div>
            </div>

            {/* Trial info */}
            {org.plan === "trial" && (
              <div className={`rounded-xl p-4 border ${org.is_trial_expired ? "bg-red-500/5 border-red-500/20" : "bg-amber-500/5 border-amber-500/20"}`}>
                <div className="flex items-center gap-2 mb-1">
                  <Clock className={`w-4 h-4 ${org.is_trial_expired ? "text-red-400" : "text-amber-400"}`} />
                  <span className={`text-sm font-semibold ${org.is_trial_expired ? "text-red-400" : "text-amber-400"}`}>
                    {org.is_trial_expired ? "Trial Expired" : `${org.trial_days_left} days left`}
                  </span>
                </div>
                <p className="text-xs text-gray-500">
                  {org.trial_ends_at ? `Ends ${new Date(org.trial_ends_at).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" })}` : "No trial end date set"}
                </p>
              </div>
            )}
          </div>
        </div>

        {/* Users */}
        <div className="rounded-2xl border border-white/8 bg-white/[0.025] p-6">
          <h2 className="font-bold text-white mb-5">Team Members ({org.users.length})</h2>
          <div className="space-y-2 max-h-[520px] overflow-y-auto pr-1">
            {org.users.length === 0 && <p className="text-gray-600 text-sm text-center py-8">No users yet</p>}
            {org.users.map(u => (
              <div key={u.id} className="flex items-center gap-3 p-3 rounded-xl bg-white/[0.02] border border-white/5 hover:bg-white/[0.04] transition-all">
                <div className="w-8 h-8 rounded-lg bg-white/5 border border-white/10 flex items-center justify-center text-xs font-bold text-gray-400 shrink-0">
                  {u.full_name?.[0] || u.email[0].toUpperCase()}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <p className="text-sm font-medium text-white truncate">{u.full_name}</p>
                    {u.is_superuser && <Shield className="w-3 h-3 text-violet-400 shrink-0" />}
                  </div>
                  <p className="text-xs text-gray-500 truncate">{u.email}</p>
                  <p className="text-xs text-gray-600">Last login: {timeAgo(u.last_login_at)}</p>
                </div>
                <div className="flex flex-col items-end gap-1.5 shrink-0">
                  <Badge label={u.status} colorClass={STATUS_COLORS[u.status] || ""} />
                  <div className="flex gap-1">
                    {u.status !== "locked" ? (
                      <button onClick={() => updateUserStatus(u.id, "locked")}
                        title="Lock user"
                        className="p-1.5 rounded-lg bg-red-500/10 border border-red-500/20 text-red-400 hover:bg-red-500/20 transition-all">
                        <Lock className="w-3 h-3" />
                      </button>
                    ) : (
                      <button onClick={() => updateUserStatus(u.id, "active")}
                        title="Unlock user"
                        className="p-1.5 rounded-lg bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 hover:bg-emerald-500/20 transition-all">
                        <Unlock className="w-3 h-3" />
                      </button>
                    )}
                    <button onClick={() => { setResetUserId(u.id); setResetPassword(""); }}
                      title="Reset password"
                      className="p-1.5 rounded-lg bg-violet-500/10 border border-violet-500/20 text-violet-400 hover:bg-violet-500/20 transition-all">
                      <RefreshCw className="w-3 h-3" />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Extend Trial Modal */}
      {showExtend && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <motion.div initial={{ scale: 0.95, opacity: 0 }} animate={{ scale: 1, opacity: 1 }}
            className="bg-[#0f0f1e] border border-white/10 rounded-2xl p-6 w-full max-w-sm">
            <h3 className="font-bold text-white text-lg mb-2">Extend Trial</h3>
            <p className="text-gray-500 text-sm mb-5">Add more days to <span className="text-white">{org.name}</span>'s trial period.</p>
            <div className="flex gap-2 mb-5">
              {[7, 14, 30].map(d => (
                <button key={d} onClick={() => setExtendDays(d)}
                  className={`flex-1 py-2 rounded-xl text-sm font-semibold border transition-all ${extendDays === d ? "bg-violet-600 border-violet-500 text-white" : "bg-white/5 border-white/10 text-gray-400 hover:bg-white/10"}`}>
                  +{d}d
                </button>
              ))}
            </div>
            <input type="number" value={extendDays} onChange={e => setExtendDays(+e.target.value)} min={1} max={365}
              className="w-full px-4 py-2.5 mb-5 rounded-xl bg-white/5 border border-white/10 text-sm text-white focus:outline-none focus:border-violet-500/50" />
            <div className="flex gap-3">
              <button onClick={() => setShowExtend(false)}
                className="flex-1 py-2.5 rounded-xl bg-white/5 border border-white/10 text-sm text-gray-300 hover:bg-white/10 transition-all">Cancel</button>
              <button onClick={extendTrial}
                className="flex-1 py-2.5 rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-sm font-semibold transition-all">
                Extend +{extendDays} days
              </button>
            </div>
          </motion.div>
        </div>
      )}

      {/* Reset Password Modal */}
      {resetUserId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <motion.div initial={{ scale: 0.95, opacity: 0 }} animate={{ scale: 1, opacity: 1 }}
            className="bg-[#0f0f1e] border border-white/10 rounded-2xl p-6 w-full max-w-sm">
            <h3 className="font-bold text-white text-lg mb-2">Reset Password</h3>
            <p className="text-gray-500 text-sm mb-5">Set a new password for this user.</p>
            <input
              type="password" placeholder="New password (min 8 chars)"
              value={resetPassword} onChange={e => setResetPassword(e.target.value)}
              className="w-full px-4 py-2.5 mb-5 rounded-xl bg-white/5 border border-white/10 text-sm text-white placeholder-gray-600 focus:outline-none focus:border-violet-500/50"
            />
            <div className="flex gap-3">
              <button onClick={() => setResetUserId(null)}
                className="flex-1 py-2.5 rounded-xl bg-white/5 border border-white/10 text-sm text-gray-300 hover:bg-white/10 transition-all">Cancel</button>
              <button onClick={doResetPassword}
                className="flex-1 py-2.5 rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-sm font-semibold transition-all">
                Reset Password
              </button>
            </div>
          </motion.div>
        </div>
      )}

      {/* Delete Confirm Modal */}
      {showDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <motion.div initial={{ scale: 0.95, opacity: 0 }} animate={{ scale: 1, opacity: 1 }}
            className="bg-[#0f0f1e] border border-red-500/20 rounded-2xl p-6 w-full max-w-sm">
            <div className="w-12 h-12 rounded-2xl bg-red-500/10 border border-red-500/20 flex items-center justify-center mb-4">
              <Trash2 className="w-6 h-6 text-red-400" />
            </div>
            <h3 className="font-bold text-white text-lg mb-2">Delete Organization?</h3>
            <p className="text-gray-500 text-sm mb-5">
              This will permanently delete <span className="text-white font-semibold">{org.name}</span> and all its users. This action cannot be undone.
            </p>
            <div className="flex gap-3">
              <button onClick={() => setShowDelete(false)}
                className="flex-1 py-2.5 rounded-xl bg-white/5 border border-white/10 text-sm text-gray-300 hover:bg-white/10 transition-all">Cancel</button>
              <button onClick={deleteOrg}
                className="flex-1 py-2.5 rounded-xl bg-red-600 hover:bg-red-500 text-white text-sm font-semibold transition-all">
                Yes, Delete
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </div>
  );
}
