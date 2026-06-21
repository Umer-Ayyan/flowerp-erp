"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, Printer, FileText } from "lucide-react";
import { portalApi } from "@/lib/portal-api";

interface InvoiceItem {
  id: string;
  description: string;
  quantity: number;
  unit_price: number;
  discount_percent: number;
  tax_percent: number;
  line_total: number;
}

interface Invoice {
  id: string;
  number: string;
  invoice_date: string;
  due_date: string;
  subtotal: number;
  discount_amount: number;
  tax_amount: number;
  freight_charges: number;
  total_amount: number;
  paid_amount: number;
  balance_due: number;
  status: string;
  currency: string;
  notes: string | null;
  terms: string | null;
  items: InvoiceItem[];
}

const STATUS_COLORS: Record<string, string> = {
  paid: "bg-green-100 text-green-700 border-green-200",
  issued: "bg-blue-100 text-blue-700 border-blue-200",
  partially_paid: "bg-yellow-100 text-yellow-700 border-yellow-200",
  overdue: "bg-red-100 text-red-700 border-red-200",
  draft: "bg-gray-100 text-gray-600 border-gray-200",
  cancelled: "bg-gray-100 text-gray-500 border-gray-200",
};

function fmt(n: number) {
  return new Intl.NumberFormat("en-PK", { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(n);
}

export default function PortalInvoiceDetailPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const [invoice, setInvoice] = useState<Invoice | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    portalApi
      .get(`/portal/invoices/${id}`)
      .then((res) => setInvoice(res.data))
      .catch((err) => {
        if (err.response?.status === 404) router.replace("/portal/invoices");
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

  if (!invoice) return null;

  const statusCls = STATUS_COLORS[invoice.status] ?? "bg-gray-100 text-gray-600 border-gray-200";

  return (
    <div className="space-y-6 max-w-4xl">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Link
            href="/portal/invoices"
            className="p-2 rounded-lg hover:bg-gray-100 transition-colors"
          >
            <ArrowLeft className="w-4 h-4 text-gray-600" />
          </Link>
          <div>
            <h1 className="text-xl font-bold text-gray-900">Invoice {invoice.number}</h1>
            <p className="text-sm text-gray-500">Issued on {invoice.invoice_date}</p>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <span className={`inline-flex items-center px-3 py-1 rounded-full text-sm font-medium border capitalize ${statusCls}`}>
            {invoice.status.replace(/_/g, " ")}
          </span>
          <button
            onClick={() => window.print()}
            className="flex items-center gap-2 px-4 py-2 border border-gray-200 rounded-lg text-sm text-gray-700 hover:bg-gray-50 transition-colors print:hidden"
          >
            <Printer className="w-4 h-4" />
            Print
          </button>
        </div>
      </div>

      {/* Invoice Card */}
      <div className="bg-white rounded-xl border border-gray-200 overflow-hidden print:border-0 print:shadow-none">
        {/* Invoice Meta */}
        <div className="p-6 border-b border-gray-100">
          <div className="flex justify-between items-start">
            <div>
              <div className="flex items-center gap-2 mb-1">
                <FileText className="w-5 h-5 text-violet-600" />
                <span className="text-lg font-bold text-gray-900">{invoice.number}</span>
              </div>
              <div className="text-sm text-gray-500 space-y-0.5">
                <p>Invoice Date: <span className="text-gray-700">{invoice.invoice_date}</span></p>
                <p>Due Date: <span className={`font-medium ${invoice.balance_due > 0 ? "text-red-600" : "text-gray-700"}`}>{invoice.due_date}</span></p>
              </div>
            </div>
            <div className="text-right">
              <p className="text-sm text-gray-500">Amount Due</p>
              <p className="text-3xl font-bold text-gray-900 mt-1">
                {invoice.currency} {fmt(invoice.balance_due)}
              </p>
            </div>
          </div>
        </div>

        {/* Line Items */}
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-gray-50 border-b border-gray-100">
              <tr>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wide">Description</th>
                <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wide">Qty</th>
                <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wide">Unit Price</th>
                <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wide">Disc %</th>
                <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wide">Tax %</th>
                <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wide">Total</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {invoice.items.map((item) => (
                <tr key={item.id}>
                  <td className="px-6 py-3.5 text-gray-900">{item.description}</td>
                  <td className="px-6 py-3.5 text-right text-gray-600">{item.quantity}</td>
                  <td className="px-6 py-3.5 text-right text-gray-600">{fmt(item.unit_price)}</td>
                  <td className="px-6 py-3.5 text-right text-gray-600">{item.discount_percent}%</td>
                  <td className="px-6 py-3.5 text-right text-gray-600">{item.tax_percent}%</td>
                  <td className="px-6 py-3.5 text-right font-medium text-gray-900">{invoice.currency} {fmt(item.line_total)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Totals */}
        <div className="px-6 py-5 border-t border-gray-100 bg-gray-50">
          <div className="max-w-xs ml-auto space-y-2 text-sm">
            <div className="flex justify-between text-gray-600">
              <span>Subtotal</span>
              <span>{invoice.currency} {fmt(invoice.subtotal)}</span>
            </div>
            {invoice.discount_amount > 0 && (
              <div className="flex justify-between text-gray-600">
                <span>Discount</span>
                <span className="text-green-600">- {invoice.currency} {fmt(invoice.discount_amount)}</span>
              </div>
            )}
            {invoice.tax_amount > 0 && (
              <div className="flex justify-between text-gray-600">
                <span>Tax</span>
                <span>{invoice.currency} {fmt(invoice.tax_amount)}</span>
              </div>
            )}
            {invoice.freight_charges > 0 && (
              <div className="flex justify-between text-gray-600">
                <span>Freight</span>
                <span>{invoice.currency} {fmt(invoice.freight_charges)}</span>
              </div>
            )}
            <div className="flex justify-between font-bold text-gray-900 border-t border-gray-200 pt-2">
              <span>Total</span>
              <span>{invoice.currency} {fmt(invoice.total_amount)}</span>
            </div>
            {invoice.paid_amount > 0 && (
              <div className="flex justify-between text-green-600">
                <span>Paid</span>
                <span>- {invoice.currency} {fmt(invoice.paid_amount)}</span>
              </div>
            )}
            <div className={`flex justify-between font-bold border-t border-gray-200 pt-2 ${invoice.balance_due > 0 ? "text-red-600" : "text-green-600"}`}>
              <span>Balance Due</span>
              <span>{invoice.currency} {fmt(invoice.balance_due)}</span>
            </div>
          </div>
        </div>

        {/* Notes & Terms */}
        {(invoice.notes || invoice.terms) && (
          <div className="px-6 py-5 border-t border-gray-100 grid sm:grid-cols-2 gap-4 text-sm">
            {invoice.notes && (
              <div>
                <p className="font-medium text-gray-700 mb-1">Notes</p>
                <p className="text-gray-500">{invoice.notes}</p>
              </div>
            )}
            {invoice.terms && (
              <div>
                <p className="font-medium text-gray-700 mb-1">Terms & Conditions</p>
                <p className="text-gray-500">{invoice.terms}</p>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
