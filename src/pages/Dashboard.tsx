import { useEffect, useState } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { supabase } from '../lib/supabase';
import type { InvoiceWithClient } from '../lib/database.types';
import {
  DollarSign, FileText, Clock, CheckCircle, TrendingUp, ArrowRight, Plus
} from 'lucide-react';
import StatusBadge from '../components/StatusBadge';

function formatCurrency(amount: number) {
  return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(amount);
}

function calcTotal(items: { quantity: number; unit_price: number }[]) {
  return items.reduce((sum, i) => sum + i.quantity * i.unit_price, 0);
}

interface DashboardProps {
  onNavigate: (page: string, params?: Record<string, string>) => void;
}

export default function Dashboard({ onNavigate }: DashboardProps) {
  const { user } = useAuth();
  const [invoices, setInvoices] = useState<InvoiceWithClient[]>([]);
  const [loading, setLoading] = useState(true);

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

  const totalRevenue = invoices
    .filter(i => i.status === 'paid')
    .reduce((sum, i) => sum + calcTotal(i.invoice_items), 0);

  const outstanding = invoices
    .filter(i => i.status === 'sent')
    .reduce((sum, i) => sum + calcTotal(i.invoice_items), 0);

  const paidCount = invoices.filter(i => i.status === 'paid').length;
  const unpaidCount = invoices.filter(i => i.status === 'sent').length;
  const draftCount = invoices.filter(i => i.status === 'draft').length;

  const recent = invoices.slice(0, 5);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="w-8 h-8 border-2 border-blue-600 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="p-6 lg:p-8 max-w-7xl mx-auto">
      {/* Header */}
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Dashboard</h1>
          <p className="text-slate-500 text-sm mt-0.5">Welcome back, here's your overview</p>
        </div>
        <button
          onClick={() => onNavigate('new-invoice')}
          className="flex items-center gap-2 px-4 py-2.5 bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold rounded-xl transition-all shadow-sm hover:shadow-md active:scale-[0.98]"
        >
          <Plus className="w-4 h-4" />
          New Invoice
        </button>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
        <StatCard
          label="Total Revenue"
          value={formatCurrency(totalRevenue)}
          icon={DollarSign}
          iconBg="bg-green-100"
          iconColor="text-green-600"
          trend={`${paidCount} paid invoice${paidCount !== 1 ? 's' : ''}`}
        />
        <StatCard
          label="Outstanding"
          value={formatCurrency(outstanding)}
          icon={Clock}
          iconBg="bg-amber-100"
          iconColor="text-amber-600"
          trend={`${unpaidCount} awaiting payment`}
        />
        <StatCard
          label="Paid Invoices"
          value={String(paidCount)}
          icon={CheckCircle}
          iconBg="bg-blue-100"
          iconColor="text-blue-600"
          trend="completed"
        />
        <StatCard
          label="Drafts"
          value={String(draftCount)}
          icon={TrendingUp}
          iconBg="bg-slate-100"
          iconColor="text-slate-600"
          trend="in progress"
        />
      </div>

      {/* Recent invoices */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100">
          <h2 className="font-semibold text-slate-900">Recent Invoices</h2>
          <button
            onClick={() => onNavigate('invoices')}
            className="flex items-center gap-1 text-sm text-blue-600 hover:text-blue-700 font-medium"
          >
            View all <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        {recent.length === 0 ? (
          <div className="text-center py-16">
            <FileText className="w-10 h-10 text-slate-300 mx-auto mb-3" />
            <p className="text-slate-500 font-medium">No invoices yet</p>
            <p className="text-slate-400 text-sm mt-1">Create your first invoice to get started</p>
            <button
              onClick={() => onNavigate('new-invoice')}
              className="mt-4 px-4 py-2 bg-blue-600 text-white text-sm font-medium rounded-lg hover:bg-blue-700 transition-colors"
            >
              Create Invoice
            </button>
          </div>
        ) : (
          <div className="divide-y divide-slate-50">
            {recent.map(invoice => (
              <div
                key={invoice.id}
                onClick={() => onNavigate('invoice-detail', { id: invoice.id })}
                className="flex items-center gap-4 px-6 py-4 hover:bg-slate-50 cursor-pointer transition-colors group"
              >
                <div className="w-10 h-10 bg-slate-100 rounded-xl flex items-center justify-center shrink-0">
                  <FileText className="w-5 h-5 text-slate-500" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="font-medium text-slate-900 text-sm">#{invoice.invoice_number}</p>
                  <p className="text-slate-500 text-xs truncate">{invoice.clients?.name}</p>
                </div>
                <StatusBadge status={invoice.status} />
                <p className="font-semibold text-slate-900 text-sm tabular-nums">
                  {formatCurrency(calcTotal(invoice.invoice_items))}
                </p>
                <ArrowRight className="w-4 h-4 text-slate-300 group-hover:text-slate-400 transition-colors" />
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function StatCard({
  label, value, icon: Icon, iconBg, iconColor, trend
}: {
  label: string;
  value: string;
  icon: React.ElementType;
  iconBg: string;
  iconColor: string;
  trend: string;
}) {
  return (
    <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5">
      <div className="flex items-center justify-between mb-4">
        <p className="text-sm font-medium text-slate-500">{label}</p>
        <div className={`w-9 h-9 ${iconBg} rounded-xl flex items-center justify-center`}>
          <Icon className={`w-4.5 h-4.5 ${iconColor}`} />
        </div>
      </div>
      <p className="text-2xl font-bold text-slate-900 tabular-nums">{value}</p>
      <p className="text-xs text-slate-400 mt-1">{trend}</p>
    </div>
  );
}
