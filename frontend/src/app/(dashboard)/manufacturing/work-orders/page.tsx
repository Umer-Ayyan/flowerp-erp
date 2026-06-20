'use client';

import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api, getErrorMessage } from '@/lib/api';
import { PageHeader } from '@/components/ui/PageHeader';
import { Modal } from '@/components/ui/Modal';
import { FormField, Input, Textarea } from '@/components/ui/FormField';
import { Button } from '@/components/ui/Button';
import { Plus, Pencil, Trash2, Search, X } from 'lucide-react';
import toast from 'react-hot-toast';

const STATUS_COLORS: Record<string, string> = {
  draft: 'bg-gray-100 text-gray-600',
  confirmed: 'bg-blue-100 text-blue-700',
  in_progress: 'bg-yellow-100 text-yellow-700',
  completed: 'bg-green-100 text-green-700',
  cancelled: 'bg-red-100 text-red-600',
};

const STATUS_TRANSITIONS: Record<string, string[]> = {
  draft: ['confirmed', 'cancelled'],
  confirmed: ['in_progress', 'cancelled'],
  in_progress: ['completed', 'cancelled'],
  completed: [],
  cancelled: [],
};

const emptyForm = {
  wo_no: '', bom_id: '', product_name: '', planned_qty: '1', unit: 'pcs',
  planned_start: '', planned_end: '', notes: '',
};

const emptyMat = { product_name: '', required_qty: '', unit: 'pcs', unit_cost: '' };

export default function WorkOrdersPage() {
  const qc = useQueryClient();
  const [modal, setModal] = useState<'create' | 'edit' | 'status' | null>(null);
  const [selected, setSelected] = useState<any>(null);
  const [form, setForm] = useState({ ...emptyForm });
  const [materials, setMaterials] = useState<any[]>([{ ...emptyMat }]);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [newStatus, setNewStatus] = useState('');
  const [producedQty, setProducedQty] = useState('');
  const [labourCost, setLabourCost] = useState('0');
  const [machineCost, setMachineCost] = useState('0');
  const [overheadCost, setOverheadCost] = useState('0');

  const { data: wos, isLoading } = useQuery({
    queryKey: ['work-orders'],
    queryFn: () => api.get('/manufacturing/work-orders').then(r => r.data),
  });

  const { data: boms } = useQuery({
    queryKey: ['boms'],
    queryFn: () => api.get('/manufacturing/bom').then(r => r.data),
  });

  const save = useMutation({
    mutationFn: (payload: any) =>
      modal === 'create'
        ? api.post('/manufacturing/work-orders', payload)
        : api.put(`/manufacturing/work-orders/${selected.id}`, payload),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['work-orders'] });
      toast.success(modal === 'create' ? 'Work order created' : 'Work order updated');
      closeModal();
    },
    onError: (e: any) => toast.error(getErrorMessage(e)),
  });

  const updateStatus = useMutation({
    mutationFn: ({ id, status, produced_qty }: { id: string; status: string; produced_qty?: number }) =>
      api.put(`/manufacturing/work-orders/${id}`, { status, ...(produced_qty !== undefined ? { produced_qty } : {}) }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['work-orders'] });
      toast.success('Status updated');
      closeModal();
    },
    onError: (e: any) => toast.error(getErrorMessage(e)),
  });

  const remove = useMutation({
    mutationFn: (id: string) => api.delete(`/manufacturing/work-orders/${id}`),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['work-orders'] });
      toast.success('Work order deleted');
      setDeleteId(null);
    },
    onError: (e: any) => toast.error(getErrorMessage(e)),
  });

  const openCreate = () => {
    setForm({ ...emptyForm });
    setMaterials([{ ...emptyMat }]);
    setModal('create');
  };

  const openEdit = (wo: any) => {
    setSelected(wo);
    setForm({
      wo_no: wo.wo_no,
      bom_id: wo.bom_id || '',
      product_name: wo.product_name,
      planned_qty: String(wo.planned_qty),
      unit: wo.unit,
      planned_start: wo.planned_start ? wo.planned_start.slice(0, 16) : '',
      planned_end: wo.planned_end ? wo.planned_end.slice(0, 16) : '',
      notes: wo.notes || '',
    });
    setMaterials(wo.materials?.length ? wo.materials.map((m: any) => ({
      product_name: m.product_name,
      required_qty: String(m.required_qty),
      unit: m.unit,
      unit_cost: String(m.unit_cost || 0),
    })) : [{ ...emptyMat }]);
    setModal('edit');
  };

  const openStatus = (wo: any) => {
    setSelected(wo);
    const transitions = STATUS_TRANSITIONS[wo.status] || [];
    setNewStatus(transitions[0] || '');
    setProducedQty(String(wo.planned_qty));
    setLabourCost('0');
    setMachineCost('0');
    setOverheadCost('0');
    setModal('status');
  };

  const closeModal = () => { setModal(null); setSelected(null); };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const validMats = materials.filter(m => m.product_name.trim());
    save.mutate({
      ...form,
      planned_qty: parseFloat(form.planned_qty),
      materials: validMats.map(m => ({
        ...m,
        required_qty: parseFloat(m.required_qty) || 0,
        unit_cost: parseFloat(m.unit_cost) || 0,
      })),
    });
  };

  const updateMat = (idx: number, field: string, value: string) => {
    setMaterials(prev => prev.map((m, i) => i === idx ? { ...m, [field]: value } : m));
  };

  const handleBOMChange = (bomId: string) => {
    setForm(p => ({ ...p, bom_id: bomId }));
    if (bomId) {
      const bom = (boms || []).find((b: any) => b.id === bomId);
      if (bom) {
        setForm(p => ({ ...p, bom_id: bomId, product_name: bom.product_name }));
        if (bom.items?.length) {
          const factor = parseFloat(form.planned_qty) / bom.quantity;
          setMaterials(bom.items.map((i: any) => ({
            product_name: i.product_name,
            required_qty: String((i.quantity * factor).toFixed(3)),
            unit: i.unit,
            unit_cost: String(i.unit_cost || 0),
          })));
        }
      }
    }
  };

  const list = (wos || []).filter((w: any) => {
    const matchSearch = !search ||
      w.wo_no.toLowerCase().includes(search.toLowerCase()) ||
      w.product_name.toLowerCase().includes(search.toLowerCase());
    const matchStatus = !statusFilter || w.status === statusFilter;
    return matchSearch && matchStatus;
  });

  return (
    <div className="p-6 space-y-6">
      <PageHeader
        title="Work Orders"
        subtitle="Schedule and track production runs"
        actions={<Button onClick={openCreate}><Plus size={16} className="mr-1" /> New Work Order</Button>}
      />

      {/* Filters */}
      <div className="flex gap-3 flex-wrap">
        <div className="relative">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
          <input
            className="pl-9 pr-4 py-2 border rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            placeholder="Search work orders..."
            value={search}
            onChange={e => setSearch(e.target.value)}
          />
        </div>
        <select
          className="px-3 py-2 border rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
          value={statusFilter}
          onChange={e => setStatusFilter(e.target.value)}
        >
          <option value="">All Statuses</option>
          <option value="draft">Draft</option>
          <option value="confirmed">Confirmed</option>
          <option value="in_progress">In Progress</option>
          <option value="completed">Completed</option>
          <option value="cancelled">Cancelled</option>
        </select>
      </div>

      {/* Table */}
      <div className="bg-white rounded-xl border overflow-hidden">
        {isLoading ? (
          <div className="text-center py-12 text-gray-400">Loading...</div>
        ) : list.length === 0 ? (
          <div className="text-center py-12 text-gray-400">No work orders found.</div>
        ) : (
          <table className="w-full text-sm">
            <thead className="bg-gray-50 border-b">
              <tr>
                {['WO No', 'Product', 'Planned Qty', 'Produced', 'Planned Start', 'Status', 'Actions'].map(h => (
                  <th key={h} className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {list.map((wo: any) => (
                <tr key={wo.id} className="border-b hover:bg-gray-50">
                  <td className="px-4 py-3 font-mono font-medium">{wo.wo_no}</td>
                  <td className="px-4 py-3 font-medium text-gray-900">{wo.product_name}</td>
                  <td className="px-4 py-3 text-gray-600">{wo.planned_qty} {wo.unit}</td>
                  <td className="px-4 py-3 text-gray-600">{wo.produced_qty || 0}</td>
                  <td className="px-4 py-3 text-gray-500 text-xs">
                    {wo.planned_start ? new Date(wo.planned_start).toLocaleDateString() : '—'}
                  </td>
                  <td className="px-4 py-3">
                    <button
                      onClick={() => STATUS_TRANSITIONS[wo.status]?.length && openStatus(wo)}
                      className={`px-2 py-1 rounded-full text-xs font-medium ${STATUS_COLORS[wo.status] || 'bg-gray-100 text-gray-600'} ${STATUS_TRANSITIONS[wo.status]?.length ? 'cursor-pointer hover:opacity-80' : 'cursor-default'}`}
                    >
                      {wo.status.replace('_', ' ')}
                    </button>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex gap-2">
                      <button onClick={() => openEdit(wo)} className="text-blue-500 hover:text-blue-700"><Pencil size={15} /></button>
                      {wo.status === 'draft' && (
                        <button onClick={() => setDeleteId(wo.id)} className="text-red-500 hover:text-red-700"><Trash2 size={15} /></button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {/* Create/Edit Modal */}
      <Modal open={modal === 'create' || modal === 'edit'} onClose={closeModal} title={modal === 'create' ? 'Create Work Order' : 'Edit Work Order'} size="xl">
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <FormField label="WO Number">
              <Input placeholder="Auto-generated" value={form.wo_no} onChange={e => setForm(p => ({ ...p, wo_no: e.target.value }))} />
            </FormField>
            <FormField label="From BOM (optional)">
              <select className="w-full px-3 py-2.5 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-violet-500 bg-white" value={form.bom_id} onChange={e => handleBOMChange(e.target.value)}>
                <option value="">— Select BOM —</option>
                {(boms || []).filter((b: any) => b.status === 'active').map((b: any) => (
                  <option key={b.id} value={b.id}>{b.bom_no} — {b.product_name}</option>
                ))}
              </select>
            </FormField>
          </div>
          <FormField label="Product Name" required>
            <Input value={form.product_name} onChange={e => setForm(p => ({ ...p, product_name: e.target.value }))} required />
          </FormField>
          <div className="grid grid-cols-3 gap-4">
            <FormField label="Planned Qty" required>
              <Input type="number" step="0.01" value={form.planned_qty} onChange={e => setForm(p => ({ ...p, planned_qty: e.target.value }))} required />
            </FormField>
            <FormField label="Unit">
              <Input value={form.unit} onChange={e => setForm(p => ({ ...p, unit: e.target.value }))} />
            </FormField>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <FormField label="Planned Start">
              <Input type="datetime-local" value={form.planned_start} onChange={e => setForm(p => ({ ...p, planned_start: e.target.value }))} />
            </FormField>
            <FormField label="Planned End">
              <Input type="datetime-local" value={form.planned_end} onChange={e => setForm(p => ({ ...p, planned_end: e.target.value }))} />
            </FormField>
          </div>
          <FormField label="Notes">
            <Textarea value={form.notes} onChange={e => setForm(p => ({ ...p, notes: e.target.value }))} rows={2} />
          </FormField>

          {/* Materials */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <h4 className="font-medium text-gray-900">Materials Required</h4>
              <button type="button" onClick={() => setMaterials(p => [...p, { ...emptyMat }])} className="text-sm text-blue-600 hover:underline flex items-center gap-1">
                <Plus size={14} /> Add Material
              </button>
            </div>
            <div className="space-y-2">
              {materials.map((m, idx) => (
                <div key={idx} className="grid grid-cols-12 gap-2 items-center">
                  <div className="col-span-4">
                    <Input placeholder="Material name" value={m.product_name} onChange={e => updateMat(idx, 'product_name', e.target.value)} />
                  </div>
                  <div className="col-span-2">
                    <Input type="number" step="0.001" placeholder="Qty" value={m.required_qty} onChange={e => updateMat(idx, 'required_qty', e.target.value)} />
                  </div>
                  <div className="col-span-2">
                    <Input placeholder="Unit" value={m.unit} onChange={e => updateMat(idx, 'unit', e.target.value)} />
                  </div>
                  <div className="col-span-2">
                    <Input type="number" step="0.01" placeholder="Unit cost" value={m.unit_cost} onChange={e => updateMat(idx, 'unit_cost', e.target.value)} />
                  </div>
                  <div className="col-span-1">
                    <button type="button" onClick={() => setMaterials(p => p.filter((_, i) => i !== idx))} className="text-red-400 hover:text-red-600">
                      <X size={16} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="flex justify-end gap-3 pt-2">
            <Button type="button" variant="secondary" onClick={closeModal}>Cancel</Button>
            <Button type="submit" loading={save.isPending}>
              {modal === 'create' ? 'Create Work Order' : 'Save Changes'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Status Modal */}
      <Modal open={modal === 'status'} onClose={closeModal} title="Update Status" size="sm">
        {selected && (
          <div className="space-y-4">
            <p className="text-sm text-gray-600">
              Change status of <strong>{selected.wo_no}</strong> from <strong>{selected.status.replace('_', ' ')}</strong> to:
            </p>
            <select className="w-full px-3 py-2.5 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-violet-500 bg-white" value={newStatus} onChange={e => setNewStatus(e.target.value)}>
              {STATUS_TRANSITIONS[selected.status]?.map((s: string) => (
                <option key={s} value={s}>{s.replace('_', ' ')}</option>
              ))}
            </select>
            {newStatus === 'completed' && (
              <div className="space-y-3">
                <div className="bg-blue-50 border border-blue-200 rounded-lg p-3 text-sm text-blue-700">
                  ✅ Completing will automatically deduct raw materials and add finished goods to inventory.
                </div>
                <FormField label={`Produced Quantity (${selected.unit})`}>
                  <Input type="number" step="0.01" value={producedQty} onChange={e => setProducedQty(e.target.value)} />
                </FormField>
                <p className="text-xs font-medium text-gray-500 uppercase tracking-wide">Additional Costs (PKR)</p>
                <div className="grid grid-cols-3 gap-3">
                  <FormField label="Labour Cost">
                    <Input type="number" step="0.01" value={labourCost} onChange={e => setLabourCost(e.target.value)} />
                  </FormField>
                  <FormField label="Machine Cost">
                    <Input type="number" step="0.01" value={machineCost} onChange={e => setMachineCost(e.target.value)} />
                  </FormField>
                  <FormField label="Overhead Cost">
                    <Input type="number" step="0.01" value={overheadCost} onChange={e => setOverheadCost(e.target.value)} />
                  </FormField>
                </div>
              </div>
            )}
            <div className="flex justify-end gap-3">
              <Button variant="secondary" onClick={closeModal}>Cancel</Button>
              <Button
                loading={updateStatus.isPending}
                onClick={() => updateStatus.mutate({
                  id: selected.id,
                  status: newStatus,
                  ...(newStatus === 'completed' ? {
                    produced_qty: parseFloat(producedQty) || 0,
                    labour_cost: parseFloat(labourCost) || 0,
                    machine_cost: parseFloat(machineCost) || 0,
                    overhead_cost: parseFloat(overheadCost) || 0,
                  } : {}),
                })}
              >
                Update Status
              </Button>
            </div>
          </div>
        )}
      </Modal>

      {/* Delete Confirm */}
      <Modal open={!!deleteId} onClose={() => setDeleteId(null)} title="Delete Work Order" size="sm">
        <p className="text-gray-600 mb-4">Delete this work order? This cannot be undone.</p>
        <div className="flex justify-end gap-3">
          <Button variant="secondary" onClick={() => setDeleteId(null)}>Cancel</Button>
          <Button variant="danger" loading={remove.isPending} onClick={() => remove.mutate(deleteId!)}>Delete</Button>
        </div>
      </Modal>
    </div>
  );
}
