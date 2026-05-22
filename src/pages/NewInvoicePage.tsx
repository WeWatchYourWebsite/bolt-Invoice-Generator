import { useEffect, useState } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { supabase } from '../lib/supabase';
import type { Client } from '../lib/database.types';
import { Plus, Trash2, AlertCircle, ChevronDown } from 'lucide-react';

interface LineItem {
  description: string;
  quantity: string;
  unit_price: string;
}

const emptyItem = (): LineItem => ({ description: '', quantity: '1', unit_price: '' });

interface Props {
  editInvoiceId?: string;
  onNavigate: (page: string, params?: Record<string, string>) => void;
}

export default function NewInvoicePage({ editInvoiceId, onNavigate }: Props) {
  const { user } = useAuth();
  const [clients, setClients] = useState<Client[]>([]);
  const [clientId, setClientId] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [notes, setNotes] = useState('');
  const [items, setItems] = useState<LineItem[]>([emptyItem()]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const isEdit = Boolean(editInvoiceId);

  useEffect(() => {
    if (!user) return;
    supabase.from('clients').select('*').eq('user_id', user.id).order('name').then(({ data }) => {
      setClients(data ?? []);
    });
  }, [user]);

  useEffect(() => {
    if (!editInvoiceId || !user) return;
    (async () => {
      const { data: inv } = await supabase
        .from('invoices')
        .select('*, invoice_items(*)')
        .eq('id', editInvoiceId)
        .eq('user_id', user.id)
        .maybeSingle();
      if (inv) {
        setClientId(inv.client_id);
        setDueDate(inv.due_date ?? '');
        setNotes(inv.notes ?? '');
        setItems(
          inv.invoice_items.length > 0
            ? inv.invoice_items.map((i: { description: string; quantity: number; unit_price: number }) => ({
                description: i.description,
                quantity: String(i.quantity),
                unit_price: String(i.unit_price),
              }))
            : [emptyItem()]
        );
      }
    })();
  }, [editInvoiceId, user]);

  const total = items.reduce((sum, i) => {
    const qty = parseFloat(i.quantity) || 0;
    const price = parseFloat(i.unit_price) || 0;
    return sum + qty * price;
  }, 0);

  const formatCurrency = (n: number) =>
    new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(n);

  const generateInvoiceNumber = () => {
    const timestamp = Date.now().toString(36).toUpperCase();
    return `INV-${timestamp}`;
  };

  const handleSave = async (status: 'draft' | 'sent') => {
    if (!user || !clientId) { setError('Please select a client'); return; }
    const validItems = items.filter(i => i.description && parseFloat(i.quantity) > 0);
    if (validItems.length === 0) { setError('Add at least one line item'); return; }

    setSaving(true);
    setError('');

    try {
      if (isEdit && editInvoiceId) {
        const { error: invErr } = await supabase
          .from('invoices')
          .update({ client_id: clientId, due_date: dueDate || null, notes, status })
          .eq('id', editInvoiceId)
          .eq('user_id', user.id);
        if (invErr) throw invErr;

        await supabase.from('invoice_items').delete().eq('invoice_id', editInvoiceId);
        const { error: itemsErr } = await supabase.from('invoice_items').insert(
          validItems.map(i => ({
            invoice_id: editInvoiceId,
            description: i.description,
            quantity: parseFloat(i.quantity),
            unit_price: parseFloat(i.unit_price),
          }))
        );
        if (itemsErr) throw itemsErr;
        onNavigate('invoice-detail', { id: editInvoiceId });
      } else {
        const invoiceNumber = generateInvoiceNumber();
        const { data: inv, error: invErr } = await supabase
          .from('invoices')
          .insert({ user_id: user.id, client_id: clientId, invoice_number: invoiceNumber, status, due_date: dueDate || null, notes })
          .select()
          .single();
        if (invErr) throw invErr;

        const { error: itemsErr } = await supabase.from('invoice_items').insert(
          validItems.map(i => ({
            invoice_id: inv.id,
            description: i.description,
            quantity: parseFloat(i.quantity),
            unit_price: parseFloat(i.unit_price),
          }))
        );
        if (itemsErr) throw itemsErr;

        if (status === 'sent') {
          await sendInvoiceEmail(inv.id);
        }

        onNavigate('invoice-detail', { id: inv.id });
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to save invoice');
    } finally {
      setSaving(false);
    }
  };

  const sendInvoiceEmail = async (invoiceId: string) => {
    const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
    const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;
    const { data: { session } } = await supabase.auth.getSession();
    if (!session) return;

    await fetch(`${supabaseUrl}/functions/v1/send-invoice`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${session.access_token}`,
        'Apikey': supabaseAnonKey,
      },
      body: JSON.stringify({ invoice_id: invoiceId }),
    });
  };

  const updateItem = (index: number, field: keyof LineItem, value: string) => {
    setItems(prev => prev.map((item, i) => i === index ? { ...item, [field]: value } : item));
  };

  return (
    <div className="p-6 lg:p-8 max-w-3xl mx-auto">
      <div className="mb-8">
        <h1 className="text-2xl font-bold text-slate-900">{isEdit ? 'Edit Invoice' : 'New Invoice'}</h1>
        <p className="text-slate-500 text-sm mt-0.5">Fill in the details below</p>
      </div>

      <div className="space-y-6">
        {/* Client & dates */}
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6">
          <h2 className="font-semibold text-slate-900 mb-4">Invoice Details</h2>
          <div className="grid sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <label className="block text-sm font-medium text-slate-700 mb-1.5">Client *</label>
              <div className="relative">
                <select
                  value={clientId}
                  onChange={e => setClientId(e.target.value)}
                  required
                  className="w-full px-3.5 py-2.5 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent appearance-none bg-white"
                >
                  <option value="">Select a client...</option>
                  {clients.map(c => (
                    <option key={c.id} value={c.id}>{c.name}</option>
                  ))}
                </select>
                <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none" />
              </div>
              {clients.length === 0 && (
                <p className="text-xs text-amber-600 mt-1">
                  No clients yet. <button onClick={() => onNavigate('clients')} className="underline">Add a client</button> first.
                </p>
              )}
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1.5">Due Date</label>
              <input
                type="date"
                value={dueDate}
                onChange={e => setDueDate(e.target.value)}
                className="w-full px-3.5 py-2.5 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              />
            </div>
          </div>
        </div>

        {/* Line items */}
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6">
          <h2 className="font-semibold text-slate-900 mb-4">Line Items</h2>

          <div className="space-y-3">
            {/* Header */}
            <div className="hidden sm:grid grid-cols-[1fr_80px_100px_36px] gap-3 text-xs font-semibold text-slate-500 uppercase tracking-wide pb-1">
              <span>Description</span>
              <span>Qty</span>
              <span>Price</span>
              <span></span>
            </div>

            {items.map((item, index) => (
              <div key={index} className="grid grid-cols-[1fr_80px_100px_36px] gap-3 items-start">
                <input
                  type="text"
                  value={item.description}
                  onChange={e => updateItem(index, 'description', e.target.value)}
                  placeholder="Service description"
                  className="w-full px-3 py-2.5 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                />
                <input
                  type="number"
                  value={item.quantity}
                  onChange={e => updateItem(index, 'quantity', e.target.value)}
                  min="0.01"
                  step="0.01"
                  placeholder="1"
                  className="w-full px-3 py-2.5 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent tabular-nums"
                />
                <input
                  type="number"
                  value={item.unit_price}
                  onChange={e => updateItem(index, 'unit_price', e.target.value)}
                  min="0"
                  step="0.01"
                  placeholder="0.00"
                  className="w-full px-3 py-2.5 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent tabular-nums"
                />
                <button
                  type="button"
                  onClick={() => setItems(prev => prev.filter((_, i) => i !== index))}
                  disabled={items.length === 1}
                  className="h-10 w-9 flex items-center justify-center rounded-xl text-slate-400 hover:text-red-500 hover:bg-red-50 transition-colors disabled:opacity-30 disabled:cursor-not-allowed"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>

          <button
            type="button"
            onClick={() => setItems(prev => [...prev, emptyItem()])}
            className="mt-4 flex items-center gap-2 text-sm text-blue-600 hover:text-blue-700 font-medium transition-colors"
          >
            <Plus className="w-4 h-4" />
            Add Line Item
          </button>

          {/* Total */}
          <div className="mt-5 pt-4 border-t border-slate-100 flex justify-end">
            <div className="text-right">
              <p className="text-sm text-slate-500">Total</p>
              <p className="text-2xl font-bold text-slate-900 tabular-nums">{formatCurrency(total)}</p>
            </div>
          </div>
        </div>

        {/* Notes */}
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6">
          <h2 className="font-semibold text-slate-900 mb-4">Notes</h2>
          <textarea
            value={notes}
            onChange={e => setNotes(e.target.value)}
            rows={3}
            placeholder="Payment terms, thank you notes, etc."
            className="w-full px-3.5 py-2.5 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent resize-none"
          />
        </div>

        {error && (
          <div className="flex items-center gap-2 p-3.5 bg-red-50 border border-red-100 rounded-xl">
            <AlertCircle className="w-4 h-4 text-red-500 shrink-0" />
            <p className="text-sm text-red-600">{error}</p>
          </div>
        )}

        {/* Actions */}
        <div className="flex gap-3 pb-8">
          <button
            type="button"
            onClick={() => onNavigate('invoices')}
            className="px-5 py-2.5 border border-slate-200 text-slate-700 text-sm font-medium rounded-xl hover:bg-slate-50 transition-colors"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={() => handleSave('draft')}
            disabled={saving}
            className="px-5 py-2.5 bg-slate-100 hover:bg-slate-200 disabled:opacity-60 text-slate-700 text-sm font-semibold rounded-xl transition-all"
          >
            {saving ? 'Saving...' : 'Save Draft'}
          </button>
          <button
            type="button"
            onClick={() => handleSave('sent')}
            disabled={saving}
            className="flex-1 py-2.5 bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white text-sm font-semibold rounded-xl transition-all shadow-sm hover:shadow-md"
          >
            {saving ? 'Sending...' : isEdit ? 'Save & Send' : 'Create & Send Invoice'}
          </button>
        </div>
      </div>
    </div>
  );
}
