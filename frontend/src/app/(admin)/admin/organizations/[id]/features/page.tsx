"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { api } from "@/lib/api";
import toast from "react-hot-toast";
import {
  ArrowLeft, Zap, Star, ToggleLeft, ToggleRight, Package,
  UtensilsCrossed, ShoppingCart, Users, DollarSign, Wrench,
  Globe, Loader2,
} from "lucide-react";

interface Feature {
  key: string;
  name: string;
  description: string;
  module: string;
  is_premium: boolean;
}

interface OrgFeatureData {
  org_id: string;
  org_name: string;
  enabled_features: string[];
}

const MODULE_ICONS: Record<string, React.ReactNode> = {
  restaurant: <UtensilsCrossed className="w-4 h-4" />,
  inventory: <Package className="w-4 h-4" />,
  sales: <ShoppingCart className="w-4 h-4" />,
  hr: <Users className="w-4 h-4" />,
  finance: <DollarSign className="w-4 h-4" />,
  manufacturing: <Wrench className="w-4 h-4" />,
  general: <Globe className="w-4 h-4" />,
};

const MODULE_COLORS: Record<string, string> = {
  restaurant: "text-orange-400 bg-orange-500/10 border-orange-500/20",
  inventory: "text-blue-400 bg-blue-500/10 border-blue-500/20",
  sales: "text-emerald-400 bg-emerald-500/10 border-emerald-500/20",
  hr: "text-purple-400 bg-purple-500/10 border-purple-500/20",
  finance: "text-yellow-400 bg-yellow-500/10 border-yellow-500/20",
  manufacturing: "text-cyan-400 bg-cyan-500/10 border-cyan-500/20",
  general: "text-gray-400 bg-gray-500/10 border-gray-500/20",
};

export default function OrgFeaturesPage() {
  const { id } = useParams<{ id: string }>();
  const [allFeatures, setAllFeatures] = useState<Feature[]>([]);
  const [orgData, setOrgData] = useState<OrgFeatureData | null>(null);
  const [toggling, setToggling] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [moduleFilter, setModuleFilter] = useState("all");

  const load = async () => {
    setLoading(true);
    try {
      const [featRes, orgRes] = await Promise.all([
        api.get("/auth/superadmin/features"),
        api.get(`/auth/superadmin/organizations/${id}/features`),
      ]);
      setAllFeatures(featRes.data);
      setOrgData(orgRes.data);
    } catch {
      toast.error("Failed to load features");
    }
    setLoading(false);
  };

  useEffect(() => { load(); }, [id]);

  const toggle = async (key: string, currentlyEnabled: boolean) => {
    setToggling(key);
    try {
      if (currentlyEnabled) {
        await api.post(`/auth/superadmin/organizations/${id}/features/disable`, { feature_key: key });
        toast.success("Feature disabled");
      } else {
        await api.post(`/auth/superadmin/organizations/${id}/features/enable`, { feature_key: key });
        toast.success("Feature enabled");
      }
      await load();
    } catch {
      toast.error("Failed to update feature");
    }
    setToggling(null);
  };

  const enableAll = async () => {
    try {
      const allKeys = allFeatures.map((f) => f.key);
      await api.put(`/auth/superadmin/organizations/${id}/features`, { feature_keys: allKeys });
      toast.success("All features enabled");
      await load();
    } catch {
      toast.error("Failed");
    }
  };

  const disableAll = async () => {
    try {
      await api.put(`/auth/superadmin/organizations/${id}/features`, { feature_keys: [] });
      toast.success("All features disabled");
      await load();
    } catch {
      toast.error("Failed");
    }
  };

  const enabledSet = new Set(orgData?.enabled_features ?? []);
  const modules = ["all", ...Array.from(new Set(allFeatures.map((f) => f.module)))];
  const filtered = allFeatures.filter((f) => {
    const matchModule = moduleFilter === "all" || f.module === moduleFilter;
    const matchSearch = !search || f.name.toLowerCase().includes(search.toLowerCase()) || f.description.toLowerCase().includes(search.toLowerCase());
    return matchModule && matchSearch;
  });

  // Group by module
  const grouped: Record<string, Feature[]> = {};
  filtered.forEach((f) => {
    if (!grouped[f.module]) grouped[f.module] = [];
    grouped[f.module].push(f);
  });

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <Loader2 className="w-8 h-8 animate-spin text-violet-500" />
      </div>
    );
  }

  return (
    <div className="p-6 max-w-5xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex items-start justify-between gap-4">
        <div className="flex items-start gap-3">
          <Link
            href={`/admin/organizations/${id}`}
            className="mt-1 text-gray-500 hover:text-gray-300 transition-colors"
          >
            <ArrowLeft className="w-5 h-5" />
          </Link>
          <div>
            <h1 className="text-2xl font-extrabold text-white flex items-center gap-2">
              <Zap className="w-6 h-6 text-violet-400" />
              Feature Management
            </h1>
            <p className="text-gray-500 text-sm mt-1">
              {orgData?.org_name} ·{" "}
              <span className="text-violet-400 font-semibold">{enabledSet.size}</span> of{" "}
              {allFeatures.length} features enabled
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={disableAll}
            className="px-3 py-2 text-sm rounded-xl bg-red-500/10 border border-red-500/20 text-red-400 hover:bg-red-500/20 transition-all"
          >
            Disable All
          </button>
          <button
            onClick={enableAll}
            className="px-3 py-2 text-sm rounded-xl bg-violet-500/10 border border-violet-500/20 text-violet-400 hover:bg-violet-500/20 transition-all"
          >
            Enable All
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-3">
        <input
          type="text"
          placeholder="Search features..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="flex-1 min-w-[200px] px-4 py-2 bg-white/5 border border-white/10 rounded-xl text-sm text-white placeholder-gray-500 focus:outline-none focus:border-violet-500/50"
        />
        <div className="flex flex-wrap gap-2">
          {modules.map((m) => (
            <button
              key={m}
              onClick={() => setModuleFilter(m)}
              className={`px-3 py-2 text-xs rounded-xl border transition-all capitalize ${
                moduleFilter === m
                  ? "bg-violet-500/20 border-violet-500/40 text-violet-300"
                  : "bg-white/5 border-white/10 text-gray-400 hover:text-gray-300"
              }`}
            >
              {m}
            </button>
          ))}
        </div>
      </div>

      {/* Feature groups */}
      {Object.entries(grouped).map(([module, features]) => (
        <div key={module} className="bg-white/5 border border-white/10 rounded-2xl overflow-hidden">
          {/* Module header */}
          <div className="flex items-center gap-3 px-5 py-3 border-b border-white/10 bg-white/3">
            <span className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold border ${MODULE_COLORS[module] ?? MODULE_COLORS.general}`}>
              {MODULE_ICONS[module] ?? <Globe className="w-4 h-4" />}
              {module.charAt(0).toUpperCase() + module.slice(1)}
            </span>
            <span className="text-gray-500 text-xs">
              {features.filter((f) => enabledSet.has(f.key)).length} / {features.length} enabled
            </span>
          </div>

          {/* Feature rows */}
          <div className="divide-y divide-white/5">
            {features.map((feature) => {
              const enabled = enabledSet.has(feature.key);
              const isToggling = toggling === feature.key;
              return (
                <div key={feature.key} className="flex items-center justify-between px-5 py-4 hover:bg-white/3 transition-colors">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-white text-sm font-semibold">{feature.name}</span>
                      {feature.is_premium && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[10px] font-bold bg-amber-500/15 border border-amber-500/30 text-amber-400">
                          <Star className="w-3 h-3" /> Premium
                        </span>
                      )}
                      {enabled && (
                        <span className="px-2 py-0.5 rounded-lg text-[10px] font-bold bg-emerald-500/15 border border-emerald-500/30 text-emerald-400">
                          ON
                        </span>
                      )}
                    </div>
                    <p className="text-gray-500 text-xs mt-0.5">{feature.description}</p>
                    <p className="text-gray-600 text-[10px] mt-1 font-mono">{feature.key}</p>
                  </div>

                  <button
                    onClick={() => toggle(feature.key, enabled)}
                    disabled={isToggling}
                    className={`ml-4 flex items-center gap-2 px-3 py-1.5 rounded-xl text-xs font-semibold border transition-all ${
                      enabled
                        ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-400 hover:bg-red-500/10 hover:border-red-500/30 hover:text-red-400"
                        : "bg-white/5 border-white/10 text-gray-500 hover:bg-violet-500/10 hover:border-violet-500/30 hover:text-violet-400"
                    } disabled:opacity-50`}
                  >
                    {isToggling ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : enabled ? (
                      <ToggleRight className="w-4 h-4" />
                    ) : (
                      <ToggleLeft className="w-4 h-4" />
                    )}
                    {enabled ? "Enabled" : "Disabled"}
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      ))}

      {filtered.length === 0 && (
        <div className="text-center py-16 text-gray-500">
          No features match your search.
        </div>
      )}
    </div>
  );
}
