'use client';

const STATUS_MAP: Record<string, string> = {
  DRAFT: 'bg-gray-100 text-gray-700',
  SUBMITTED: 'bg-yellow-100 text-yellow-800',
  APPROVED: 'bg-gray-100 text-gray-800',
  SENT: 'bg-gray-100 text-gray-800',
  CONFIRMED: 'bg-gray-100 text-gray-800',
  PICKING: 'bg-orange-100 text-orange-800',
  PICKED: 'bg-gray-100 text-gray-800',
  DISPATCHED: 'bg-gray-100 text-gray-800',
  DELIVERED: 'bg-green-100 text-green-800',
  CANCELLED: 'bg-red-100 text-red-800',
  RECEIVED: 'bg-green-100 text-green-800',
  PARTIALLY_RECEIVED: 'bg-orange-100 text-orange-800',
  ACCEPTED: 'bg-green-100 text-green-800',
  ISSUED: 'bg-gray-100 text-gray-800',
  PAID: 'bg-green-100 text-green-800',
  PARTIALLY_PAID: 'bg-yellow-100 text-yellow-800',
  OVERDUE: 'bg-red-100 text-red-800',
  ACTIVE: 'bg-green-100 text-green-800',
  INACTIVE: 'bg-gray-100 text-gray-600',
  PENDING: 'bg-yellow-100 text-yellow-800',
  PROCESSED: 'bg-green-100 text-green-800',
  PRESENT: 'bg-green-100 text-green-800',
  ABSENT: 'bg-red-100 text-red-800',
  LATE: 'bg-orange-100 text-orange-800',
};

export function StatusBadge({ status }: { status: string }) {
  const cls = STATUS_MAP[status?.toUpperCase()] || 'bg-gray-100 text-gray-700';
  return (
    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ring-1 ring-inset ring-black/5 ${cls}`}>
      {status?.replace(/_/g, ' ')}
    </span>
  );
}
