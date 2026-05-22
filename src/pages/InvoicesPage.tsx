import { useEffect, useState } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { supabase } from '../lib/supabase';
import type { InvoiceWithClient } from '../lib/database.types';
import { FileText, Plus, ArrowRight, Search, Filter } from 'lucide-react';
import StatusBadge from '../components/StatusBadge';

function formatCurrency(amount: number) {
  return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(amount);
}

function calcTotal(items: { quantity: number; unit_price: number }[]) {
  return items.reduce((sum, i) => sum + i.quantity * i.unit_price, 0);
}

function formatDate(date: string | null) {
  if (!date) return '—';
  return new Date(date).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

type FilterStatus = 'all' | 'draft' | 'sent' | 'paid' | 'cancelled';

interface InvoicesPageProps {
  onNavigate: (page: string, params?: Record<string, string>) => void;
}

export default function InvoicesPage({ onNavigate }: InvoicesPageProps) {
  const { user } = useAuth();
  const [invoices, setInvoices] = useState<InvoiceWithClient[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<FilterStatus>('all');

  useEffect(() => {
    if (!user) return;
    supabase
      .from('invoices')
      .select('*, clients(*), invoice_items(*)')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false })
      .then(({ data }) => {
        setInvoices((data as InvoiceWithClient[]) ?? []);
        setLoading(false);
      });
  }, [user]);

  const filtered = invoices.filter(inv => {
    const matchesSearch =
      inv.invoice_number.toLowerCase().includes(search.toLowerCase()) ||
      inv.clients?.name.toLowerCase().includes(search.toLowerCase());
    const matchesStatus = statusFilter === 'all' || inv.status === statusFilter;
    return matchesSearch && matchesStatus;
  });

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="w-8 h-8 border-2 border-blue-600 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="p-6 lg:p-8 max-w-7xl mx-auto">
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Invoices</h1>
          <p className="text-slate-500 text-sm mt-0.5">{invoices.length} total invoice{invoices.length !== 1 ? 's' : ''}</p>
        </div>
        <button
          onClick={() => onNavigate('new-invoice')}
          className="flex items-center gap-2 px-4 py-2.5 bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold rounded-xl transition-all shadow-sm hover:shadow-md active:scale-[0.98]"
        >
          <Plus className="w-4 h-4" />
          New Invoice
        </button>
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-3 mb-6">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="Search invoices..."
            className="w-full pl-9 pr-4 py-2.5 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent bg-white"
          />
        </div>
        <div className="flex items-center gap-2">
          <Filter className="w-4 h-4 text-slate-400" />
          <div className="flex gap-1">
            {(['all', 'draft', 'sent', 'paid', 'cancelled'] as FilterStatus[]).map(s => (
              <button
                key={s}
                onClick={() => setStatusFilter(s)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors capitalize ${
                  statusFilter === s
                    ? 'bg-blue-600 text-white'
                    : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'
                }`}
              >
                {s}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Table */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        {filtered.length === 0 ? (
          <div className="text-center py-16">
            <FileText className="w-10 h-10 text-slate-300 mx-auto mb-3" />
            <p className="text-slate-500 font-medium">No invoices found</p>
            <p className="text-slate-400 text-sm mt-1">
              {invoices.length === 0 ? 'Create your first invoice to get started' : 'Try adjusting your search or filter'}
            </p>
          </div>
        ) : (
          <>
            {/* Table header */}
            <div className="hidden md:grid grid-cols-[1fr_1.5fr_auto_auto_auto_auto] gap-4 px-6 py-3 bg-slate-50 border-b border-slate-100 text-xs font-semibold text-slate-500 uppercase tracking-wide">
              <span>Invoice #</span>
              <span>Client</span>
              <span>Date</span>
              <span>Due Date</span>
              <span>Status</span>
              <span className="text-right">Amount</span>
            </div>
            <div className="divide-y divide-slate-50">
              {filtered.map(invoice => (
                <div
                  key={invoice.id}
                  onClick={() => onNavigate('invoice-detail', { id: invoice.id })}
                  className="flex md:grid md:grid-cols-[1fr_1.5fr_auto_auto_auto_auto] items-center gap-4 px-6 py-4 hover:bg-slate-50 cursor-pointer transition-colors group"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-8 h-8 bg-slate-100 rounded-lg flex items-center justify-center shrink-0">
                      <FileText className="w-4 h-4 text-slate-500" />
                    </div>
                    <span className="font-medium text-slate-900 text-sm">#{invoice.invoice_number}</span>
                  </div>
                  <span className="text-sm text-slate-600 truncate hidden md:block">{invoice.clients?.name}</span>
                  <span className="text-sm text-slate-500 hidden md:block">{formatDate(invoice.created_at)}</span>
                  <span className="text-sm text-slate-500 hidden md:block">{formatDate(invoice.due_date)}</span>
                  <StatusBadge status={invoice.status} />
                  <div className="flex items-center gap-2 ml-auto md:ml-0">
                    <span className="font-semibold text-slate-900 text-sm tabular-nums">
                      {formatCurrency(calcTotal(invoice.invoice_items))}
                    </span>
                    <ArrowRight className="w-4 h-4 text-slate-300 group-hover:text-slate-400 transition-colors" />
                  </div>
                </div>
              ))}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
