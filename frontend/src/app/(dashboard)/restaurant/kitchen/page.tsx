'use client';

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api, getErrorMessage } from '@/lib/api';
import { PageHeader } from '@/components/ui/PageHeader';
import { Button } from '@/components/ui/Button';
import { RefreshCw, Clock, CheckCircle } from 'lucide-react';
import toast from 'react-hot-toast';

const ITEM_STATUS_COLORS: Record<string, string> = {
  pending: 'bg-yellow-100 border-yellow-300 text-yellow-800',
  preparing: 'bg-orange-100 border-orange-300 text-orange-800',
  ready: 'bg-green-100 border-green-300 text-green-800',
  served: 'bg-gray-100 border-gray-300 text-gray-500',
};

const ORDER_STATUS_COLORS: Record<string, string> = {
  confirmed: 'bg-blue-500',
  preparing: 'bg-orange-500',
};

export default function KitchenPage() {
  const qc = useQueryClient();

  const { data: orders, isLoading, refetch } = useQuery({
    queryKey: ['kitchen-orders'],
    queryFn: () => api.get('/restaurant/orders/kitchen').then(r => r.data),
    refetchInterval: 15000, // auto-refresh every 15s
  });

  const updateOrderStatus = useMutation({
    mutationFn: ({ id, status }: any) => api.put(`/restaurant/orders/${id}/status`, { status }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['kitchen-orders'] }); toast.success('Order updated'); },
    onError: (e: any) => toast.error(getErrorMessage(e)),
  });

  const updateItemStatus = useMutation({
    mutationFn: ({ orderId, itemId, status }: any) => api.put(`/restaurant/orders/${orderId}/item/${itemId}/status`, { status }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['kitchen-orders'] }),
    onError: (e: any) => toast.error(getErrorMessage(e)),
  });

  const kitchenOrders = orders || [];

  const getElapsed = (createdAt: string) => {
    const diff = Math.floor((Date.now() - new Date(createdAt).getTime()) / 60000);
    return diff;
  };

  return (
    <div className="p-6 space-y-4">
      <div className="flex items-center justify-between">
        <PageHeader title="Kitchen Display" subtitle="Live orders for kitchen staff" />
        <div className="flex items-center gap-3">
          <span className="text-xs text-gray-400">Auto-refresh every 15s</span>
          <Button variant="secondary" onClick={() => refetch()}>
            <RefreshCw size={14} className="mr-1" /> Refresh
          </Button>
        </div>
      </div>

      {isLoading ? (
        <div className="text-center py-20 text-gray-400">Loading kitchen orders...</div>
      ) : kitchenOrders.length === 0 ? (
        <div className="text-center py-20">
          <CheckCircle size={48} className="mx-auto text-green-400 mb-3" />
          <p className="text-gray-500 font-medium">All clear! No active orders in the kitchen.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {kitchenOrders.map((order: any) => {
            const elapsed = getElapsed(order.created_at);
            const isUrgent = elapsed > 20;
            return (
              <div key={order.id} className={`bg-white rounded-xl border-2 overflow-hidden ${isUrgent ? 'border-red-400' : 'border-gray-200'}`}>
                {/* Order Header */}
                <div className={`px-4 py-3 flex items-center justify-between ${ORDER_STATUS_COLORS[order.status] || 'bg-gray-500'}`}>
                  <div>
                    <span className="text-[#101828] font-bold text-lg">{order.order_no}</span>
                    <span className="text-[#101828]/80 text-sm ml-2 capitalize">{order.order_type.replace('_', ' ')}</span>
                  </div>
                  <div className={`flex items-center gap-1 text-sm font-medium px-2 py-1 rounded-full ${isUrgent ? 'bg-red-500 text-white' : 'bg-white/20 text-white'}`}>
                    <Clock size={13} />
                    {elapsed}m
                  </div>
                </div>

                {/* Items */}
                <div className="p-4 space-y-2">
                  {order.items?.filter((i: any) => i.status !== 'served' && i.status !== 'cancelled').map((item: any) => (
                    <div key={item.id} className={`flex items-center justify-between p-2 rounded-lg border ${ITEM_STATUS_COLORS[item.status] || 'bg-gray-50 border-gray-200'}`}>
                      <div className="flex-1">
                        <span className="font-semibold">{item.qty}×</span>
                        <span className="ml-1 font-medium">{item.item_name}</span>
                        {item.variant && <span className="text-xs ml-1 opacity-70">({item.variant})</span>}
                        {item.notes && <p className="text-xs opacity-70 mt-0.5"> {item.notes}</p>}
                      </div>
                      <div className="flex gap-1 ml-2">
                        {item.status === 'pending' && (
                          <button onClick={() => updateItemStatus.mutate({ orderId: order.id, itemId: item.id, status: 'preparing' })}
                            className="text-xs px-2 py-1 bg-orange-500 text-white rounded-md hover:bg-orange-600 font-medium">
                            Start
                          </button>
                        )}
                        {item.status === 'preparing' && (
                          <button onClick={() => updateItemStatus.mutate({ orderId: order.id, itemId: item.id, status: 'ready' })}
                            className="text-xs px-2 py-1 bg-green-500 text-white rounded-md hover:bg-green-600 font-medium">
                            Ready ✓
                          </button>
                        )}
                        {item.status === 'ready' && (
                          <span className="text-xs px-2 py-1 bg-green-600 text-white rounded-md font-medium">✓ Ready</span>
                        )}
                      </div>
                    </div>
                  ))}
                </div>

                {/* Order Actions */}
                <div className="px-4 pb-4 flex gap-2">
                  {order.status === 'confirmed' && (
                    <Button className="flex-1" onClick={() => updateOrderStatus.mutate({ id: order.id, status: 'preparing' })}>
                      Start Preparing
                    </Button>
                  )}
                  {order.status === 'preparing' && (
                    <Button className="flex-1 bg-green-600 hover:bg-green-700" onClick={() => updateOrderStatus.mutate({ id: order.id, status: 'ready' })}>
                      Mark All Ready ✓
                    </Button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
