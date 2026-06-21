"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, Package } from "lucide-react";
import { portalApi } from "@/lib/portal-api";

interface Order {
  id: string;
  number: string;
  order_date: string;
  expected_delivery_date: string | null;
  delivery_date: string | null;
  status: string;
  subtotal: number;
  discount_amount: number;
  tax_amount: number;
  freight_charges: number;
  total_amount: number;
  delivery_notes: string | null;
}

const STATUS_COLORS: Record<string, string> = {
  draft: "bg-gray-100 text-gray-600 border-gray-200",
  confirmed: "bg-blue-100 text-blue-700 border-blue-200",
  approved: "bg-indigo-100 text-indigo-700 border-indigo-200",
  dispatched: "bg-purple-100 text-purple-700 border-purple-200",
  delivered: "bg-green-100 text-green-700 border-green-200",
  invoiced: "bg-teal-100 text-teal-700 border-teal-200",
  cancelled: "bg-red-100 text-red-600 border-red-200",
};

function fmt(n: number) {
  return new Intl.NumberFormat("en-PK", { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(n);
}

export default function PortalOrderDetailPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const [order, setOrder] = useState<Order | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    portalApi
      .get(`/portal/orders/${id}`)
      .then((res) => setOrder(res.data))
      .catch((err) => {
        if (err.response?.status === 404) router.replace("/portal/orders");
      })
      .finally(() => setLoading(false));
  }, [id, router]);

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-64">
        <div className="w-8 h-8 border-2 border-violet-600 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (!order) return null;

  const statusCls = STATUS_COLORS[order.status] ?? "bg-gray-100 text-gray-600 border-gray-200";

  return (
    <div className="space-y-6 max-w-3xl">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Link href="/portal/orders" className="p-2 rounded-lg hover:bg-gray-100 transition-colors">
            <ArrowLeft className="w-4 h-4 text-gray-600" />
          </Link>
          <div>
            <h1 className="text-xl font-bold text-gray-900">Order {order.number}</h1>
            <p className="text-sm text-gray-500">Placed on {order.order_date}</p>
          </div>
        </div>
        <span className={`inline-flex items-center px-3 py-1 rounded-full text-sm font-medium border capitalize ${statusCls}`}>
          {order.status.replace(/_/g, " ")}
        </span>
      </div>

      {/* Order Details Card */}
      <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
        <div className="px-6 py-5 border-b border-gray-100">
          <div className="flex items-center gap-2 mb-4">
            <Package className="w-5 h-5 text-violet-600" />
            <h2 className="font-semibold text-gray-900">Order Details</h2>
          </div>
          <div className="grid sm:grid-cols-2 gap-4 text-sm">
            <div>
              <p className="text-gray-500">Order Date</p>
              <p className="font-medium text-gray-900 mt-0.5">{order.order_date}</p>
            </div>
            {order.expected_delivery_date && (
              <div>
                <p className="text-gray-500">Expected Delivery</p>
                <p className="font-medium text-gray-900 mt-0.5">{order.expected_delivery_date}</p>
              </div>
            )}
            {order.delivery_date && (
              <div>
                <p className="text-gray-500">Delivered On</p>
                <p className="font-medium text-green-600 mt-0.5">{order.delivery_date}</p>
              </div>
            )}
            <div>
              <p className="text-gray-500">Status</p>
              <p className="font-medium text-gray-900 mt-0.5 capitalize">{order.status.replace(/_/g, " ")}</p>
            </div>
          </div>
        </div>

        {/* Financials */}
        <div className="px-6 py-5 bg-gray-50">
          <div className="max-w-xs ml-auto space-y-2 text-sm">
            <div className="flex justify-between text-gray-600">
              <span>Subtotal</span>
              <span>PKR {fmt(order.subtotal)}</span>
            </div>
            {order.discount_amount > 0 && (
              <div className="flex justify-between text-gray-600">
                <span>Discount</span>
                <span className="text-green-600">- PKR {fmt(order.discount_amount)}</span>
              </div>
            )}
            {order.tax_amount > 0 && (
              <div className="flex justify-between text-gray-600">
                <span>Tax</span>
                <span>PKR {fmt(order.tax_amount)}</span>
              </div>
            )}
            {order.freight_charges > 0 && (
              <div className="flex justify-between text-gray-600">
                <span>Freight</span>
                <span>PKR {fmt(order.freight_charges)}</span>
              </div>
            )}
            <div className="flex justify-between font-bold text-gray-900 border-t border-gray-200 pt-2">
              <span>Total</span>
              <span>PKR {fmt(order.total_amount)}</span>
            </div>
          </div>
        </div>

        {order.delivery_notes && (
          <div className="px-6 py-4 border-t border-gray-100">
            <p className="text-sm font-medium text-gray-700 mb-1">Delivery Notes</p>
            <p className="text-sm text-gray-500">{order.delivery_notes}</p>
          </div>
        )}
      </div>
    </div>
  );
}
