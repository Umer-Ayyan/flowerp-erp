"use client";

import { useState, useEffect } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { Building2, Bell, Shield, Palette, Database } from "lucide-react";
import toast from "react-hot-toast";

interface OrgSettings {
  company_name: string;
  company_address: string;
  company_phone: string;
  company_email: string;
  tax_number: string;
  currency: string;
  fiscal_year_start: string;
  timezone: string;
}

const TABS = [
  { id: "company", label: "Company", icon: Building2 },
  { id: "notifications", label: "Notifications", icon: Bell },
  { id: "security", label: "Security", icon: Shield },
  { id: "appearance", label: "Appearance", icon: Palette },
  { id: "demo", label: "Demo Data", icon: Database },
];

const CURRENCIES = ["PKR", "USD", "AED", "GBP", "EUR"];
const TIMEZONES = ["Asia/Karachi", "Asia/Dubai", "Asia/Kolkata", "UTC", "America/New_York", "Europe/London"];

export default function SettingsPage() {
  const [activeTab, setActiveTab] = useState("company");
  const [form, setForm] = useState<OrgSettings>({ company_name: "", company_address: "", company_phone: "", company_email: "", tax_number: "", currency: "PKR", fiscal_year_start: "01-01", timezone: "Asia/Karachi" });
  const [pwForm, setPwForm] = useState({ current_password: "", new_password: "", confirm_password: "" });

  const { data } = useQuery<OrgSettings>({
    queryKey: ["org-settings"],
    queryFn: () => api.get("/auth/organization/settings").then((r) => r.data),
  });

  useEffect(() => { if (data) setForm((f) => ({ ...f, ...data })); }, [data]);

  const saveMut = useMutation({
    mutationFn: (body: any) => api.put("/auth/organization/settings", body),
    onSuccess: () => toast.success("Settings saved"),
    onError: (e: any) => toast.error(e?.response?.data?.detail || "Failed to save"),
  });

  const seedDemoMut = useMutation({
    mutationFn: () => api.post("/auth/demo-data/seed", { industry: "default" }),
    onSuccess: (res) => {
      const data = res.data;
      if (data.seeded) {
        toast.success(data.message || "Demo data loaded!");
      } else {
        toast.error(data.message || "Demo data already exists.");
      }
    },
    onError: (e: any) => toast.error(e?.response?.data?.detail || "Failed to load demo data"),
  });

  const changePwMut = useMutation({
    mutationFn: (body: any) => api.post("/auth/change-password", body),
    onSuccess: () => { toast.success("Password changed"); setPwForm({ current_password: "", new_password: "", confirm_password: "" }); },
    onError: (e: any) => toast.error(e?.response?.data?.detail || "Failed to change password"),
  });

  const submitPw = () => {
    if (pwForm.new_password !== pwForm.confirm_password) { toast.error("Passwords do not match"); return; }
    if (pwForm.new_password.length < 8) { toast.error("Password must be at least 8 characters"); return; }
    changePwMut.mutate({ current_password: pwForm.current_password, new_password: pwForm.new_password });
  };

  return (
    <div className="p-6 max-w-5xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Settings</h1>
        <p className="text-sm text-gray-500 mt-0.5">Manage your organization and account preferences</p>
      </div>

      <div className="flex gap-6">
        <aside className="w-52 shrink-0">
          <nav className="space-y-1">
            {TABS.map(({ id, label, icon: Icon }) => (
              <button key={id} onClick={() => setActiveTab(id)}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-colors ${activeTab === id ? "bg-blue-600 text-white" : "text-gray-600 hover:bg-gray-100"}`}>
                <Icon className="h-4 w-4" />{label}
              </button>
            ))}
          </nav>
        </aside>

        <div className="flex-1">
          {activeTab === "company" && (
            <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6 space-y-5">
              <h2 className="text-base font-bold text-gray-900">Company Information</h2>
              <div className="grid grid-cols-2 gap-4">
                {[
                  { label: "Company Name", key: "company_name", placeholder: "FlowERP Ltd" },
                  { label: "Tax / NTN Number", key: "tax_number", placeholder: "1234567-8" },
                  { label: "Phone", key: "company_phone", placeholder: "+92-21-1234567" },
                  { label: "Email", key: "company_email", placeholder: "info@company.com" },
                ].map(({ label, key, placeholder }) => (
                  <div key={key}>
                    <label className="block text-xs font-semibold text-gray-500 uppercase mb-1.5">{label}</label>
                    <input value={(form as any)[key]} onChange={(e) => setForm((f) => ({ ...f, [key]: e.target.value }))} placeholder={placeholder}
                      className="w-full border border-gray-200 rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-violet-500" />
                  </div>
                ))}
              </div>
              <div>
                <label className="block text-xs font-semibold text-gray-500 uppercase mb-1.5">Address</label>
                <textarea value={form.company_address} onChange={(e) => setForm((f) => ({ ...f, company_address: e.target.value }))} rows={2} placeholder="Company address"
                  className="w-full border border-gray-200 rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-violet-500 resize-none" />
              </div>
              <div className="grid grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-gray-500 uppercase mb-1.5">Currency</label>
                  <select value={form.currency} onChange={(e) => setForm((f) => ({ ...f, currency: e.target.value }))}
                    className="w-full border border-gray-200 rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-violet-500">
                    {CURRENCIES.map((c) => <option key={c}>{c}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-500 uppercase mb-1.5">Timezone</label>
                  <select value={form.timezone} onChange={(e) => setForm((f) => ({ ...f, timezone: e.target.value }))}
                    className="w-full border border-gray-200 rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-violet-500">
                    {TIMEZONES.map((t) => <option key={t}>{t}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-500 uppercase mb-1.5">Fiscal Year Start</label>
                  <input value={form.fiscal_year_start} onChange={(e) => setForm((f) => ({ ...f, fiscal_year_start: e.target.value }))} placeholder="01-01"
                    className="w-full border border-gray-200 rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-violet-500" />
                </div>
              </div>
              <div className="flex justify-end pt-2">
                <button onClick={() => saveMut.mutate(form)} disabled={saveMut.isPending} className="px-5 py-2.5 bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold rounded-xl transition-colors disabled:opacity-50">
                  {saveMut.isPending ? "Saving..." : "Save Changes"}
                </button>
              </div>
            </div>
          )}

          {activeTab === "security" && (
            <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6 space-y-5">
              <h2 className="text-base font-bold text-gray-900">Change Password</h2>
              {[
                { label: "Current Password", key: "current_password" },
                { label: "New Password", key: "new_password" },
                { label: "Confirm New Password", key: "confirm_password" },
              ].map(({ label, key }) => (
                <div key={key}>
                  <label className="block text-xs font-semibold text-gray-500 uppercase mb-1.5">{label}</label>
                  <input type="password" value={(pwForm as any)[key]} onChange={(e) => setPwForm((f) => ({ ...f, [key]: e.target.value }))}
                    className="w-full border border-gray-200 rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-violet-500 max-w-sm" />
                </div>
              ))}
              <div className="flex justify-end pt-2">
                <button onClick={submitPw} disabled={changePwMut.isPending || !pwForm.current_password || !pwForm.new_password}
                  className="px-5 py-2.5 bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold rounded-xl transition-colors disabled:opacity-50">
                  {changePwMut.isPending ? "Changing..." : "Change Password"}
                </button>
              </div>
            </div>
          )}

          {activeTab === "notifications" && (
            <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6 space-y-4">
              <h2 className="text-base font-bold text-gray-900">Notification Preferences</h2>
              {[
                { label: "Low stock alerts", desc: "Get notified when product stock falls below reorder level" },
                { label: "New order received", desc: "Email notification for each new sales order" },
                { label: "Payment overdue", desc: "Alert when customer payment is overdue" },
                { label: "Purchase order approval", desc: "Notify on purchase orders awaiting approval" },
              ].map(({ label, desc }) => (
                <label key={label} className="flex items-start justify-between gap-4 p-4 rounded-xl border border-gray-100 hover:bg-gray-50 cursor-pointer transition-colors">
                  <div>
                    <p className="text-sm font-medium text-gray-900">{label}</p>
                    <p className="text-xs text-gray-500 mt-0.5">{desc}</p>
                  </div>
                  <input type="checkbox" defaultChecked className="mt-0.5 rounded accent-blue-600" />
                </label>
              ))}
              <div className="flex justify-end pt-2">
                <button onClick={() => toast.success("Notification preferences saved")} className="px-5 py-2.5 bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold rounded-xl transition-colors">Save Preferences</button>
              </div>
            </div>
          )}

          {activeTab === "appearance" && (
            <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6 space-y-4">
              <h2 className="text-base font-bold text-gray-900">Appearance</h2>
              <p className="text-sm text-gray-500">Theme and display preferences</p>
              <div className="grid grid-cols-3 gap-3">
                {["Light", "Dark", "System"].map((theme) => (
                  <button key={theme} onClick={() => toast.success(`${theme} theme selected`)}
                    className={`p-4 rounded-xl border-2 text-sm font-medium transition-colors ${theme === "Light" ? "border-blue-500 bg-blue-50 text-blue-700" : "border-gray-200 text-gray-600 hover:border-gray-300"}`}>
                    {theme}
                  </button>
                ))}
              </div>
              <p className="text-xs text-gray-400">Dark mode coming soon</p>
            </div>
          )}

          {activeTab === "demo" && (
            <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6 space-y-6">
              <div>
                <h2 className="text-base font-bold text-gray-900">Load Sample Data</h2>
                <p className="text-sm text-gray-500 mt-1">
                  Populate your workspace with realistic sample products, customers, suppliers, orders, and employees to explore FlowERP without entering your own data first.
                </p>
              </div>

              <div className="rounded-xl border border-amber-200 bg-amber-50 p-4">
                <p className="text-sm font-medium text-amber-800">Before you load demo data</p>
                <ul className="mt-1.5 text-sm text-amber-700 space-y-1 list-disc list-inside">
                  <li>Demo data will only be added if your workspace is currently empty (no products).</li>
                  <li>Includes products, customers, suppliers, a sales order, a purchase order, and 5 employees.</li>
                  <li>You can delete this data anytime from the respective modules.</li>
                </ul>
              </div>

              <div className="grid grid-cols-3 gap-4">
                {[
                  { label: "5 Products", desc: "With categories & stock" },
                  { label: "3 Customers", desc: "Pakistani CRM contacts" },
                  { label: "3 Suppliers", desc: "Vendor records" },
                  { label: "1 Sales Order", desc: "Confirmed with 2 lines" },
                  { label: "1 Purchase Order", desc: "Submitted to supplier" },
                  { label: "5 Employees", desc: "HR records with salaries" },
                ].map(({ label, desc }) => (
                  <div key={label} className="rounded-xl border border-gray-100 bg-gray-50 p-3">
                    <p className="text-sm font-semibold text-gray-800">{label}</p>
                    <p className="text-xs text-gray-500 mt-0.5">{desc}</p>
                  </div>
                ))}
              </div>

              <div className="flex justify-end pt-2">
                <button
                  onClick={() => seedDemoMut.mutate()}
                  disabled={seedDemoMut.isPending}
                  className="px-6 py-2.5 bg-violet-600 hover:bg-violet-700 text-white text-sm font-semibold rounded-xl transition-colors disabled:opacity-50 flex items-center gap-2"
                >
                  <Database className="h-4 w-4" />
                  {seedDemoMut.isPending ? "Loading Demo Data..." : "Load Demo Data"}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
