import { useEffect, useState } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { supabase } from '../lib/supabase';
import type { InvoiceWithClient } from '../lib/database.types';
import StatusBadge from '../components/StatusBadge';
import {
  ArrowLeft, Send, Pencil, Trash2, Copy, CheckCircle,
  Calendar, User, MapPin, Mail, FileText
} from 'lucide-react';

function formatCurrency(amount: number) {
  return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(amount);
}

function formatDate(date: string | null) {
  if (!date) return '—';
  return new Date(date).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });
}

interface Props {
  invoiceId: string;
  onNavigate: (page: string, params?: Record<string, string>) => void;
}

export default function InvoiceDetailPage({ invoiceId, onNavigate }: Props) {
  const { user } = useAuth();
  const [invoice, setInvoice] = useState<InvoiceWithClient | null>(null);
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [copied, setCopied] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [sendMsg, setSendMsg] = useState('');

  const loadInvoice = async () => {
    const { data } = await supabase
      .from('invoices')
      .select('*, clients(*), invoice_items(*)')
      .eq('id', invoiceId)
      .maybeSingle();
    setInvoice(data as InvoiceWithClient);
    setLoading(false);
  };

  useEffect(() => { loadInvoice(); }, [invoiceId]);

  const total = invoice?.invoice_items?.reduce((sum, i) => sum + i.quantity * i.unit_price, 0) ?? 0;

  const paymentLink = `${window.location.origin}?invoice=${invoiceId}`;

  const copyLink = async () => {
    await navigator.clipboard.writeText(paymentLink);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const sendEmail = async () => {
    setSending(true);
    setSendMsg('');
    try {
      const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
      const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) return;

      const res = await fetch(`${supabaseUrl}/functions/v1/send-invoice`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${session.access_token}`,
          'Apikey': supabaseAnonKey,
        },
        body: JSON.stringify({ invoice_id: invoiceId }),
      });

      const result = await res.json();
      if (res.ok) {
        setSendMsg('Invoice sent successfully!');
        await supabase.from('invoices').update({ status: 'sent' }).eq('id', invoiceId);
        await loadInvoice();
      } else {
        setSendMsg(result.error || 'Failed to send invoice');
      }
    } catch {
      setSendMsg('Failed to send invoice');
    } finally {
      setSending(false);
    }
  };

  const handleDelete = async () => {
    setDeleting(true);
    await supabase.from('invoices').delete().eq('id', invoiceId);
    onNavigate('invoices');
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="w-8 h-8 border-2 border-blue-600 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (!invoice) {
    return (
      <div className="p-8 text-center">
        <p className="text-slate-500">Invoice not found</p>
        <button onClick={() => onNavigate('invoices')} className="mt-3 text-blue-600 hover:underline text-sm">
          Back to invoices
        </button>
      </div>
    );
  }

  const canEdit = invoice.status === 'draft' || invoice.status === 'sent';

  return (
    <div className="p-6 lg:p-8 max-w-4xl mx-auto">
      {/* Top nav */}
      <div className="flex items-center justify-between mb-8">
        <button
          onClick={() => onNavigate('invoices')}
          className="flex items-center gap-2 text-sm text-slate-500 hover:text-slate-700 font-medium transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Invoices
        </button>
        <div className="flex items-center gap-2">
          {canEdit && (
            <button
              onClick={() => onNavigate('edit-invoice', { id: invoiceId })}
              className="flex items-center gap-1.5 px-3.5 py-2 border border-slate-200 text-slate-700 text-sm font-medium rounded-xl hover:bg-slate-50 transition-colors"
            >
              <Pencil className="w-3.5 h-3.5" />
              Edit
            </button>
          )}
          {invoice.status !== 'paid' && (
            <button
              onClick={sendEmail}
              disabled={sending}
              className="flex items-center gap-1.5 px-3.5 py-2 bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold rounded-xl transition-all disabled:opacity-60"
            >
              <Send className="w-3.5 h-3.5" />
              {sending ? 'Sending...' : 'Send Invoice'}
            </button>
          )}
          {!confirmDelete ? (
            <button
              onClick={() => setConfirmDelete(true)}
              className="p-2 border border-slate-200 rounded-xl text-slate-400 hover:text-red-500 hover:bg-red-50 hover:border-red-200 transition-colors"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          ) : (
            <div className="flex items-center gap-2">
              <span className="text-sm text-red-600">Delete invoice?</span>
              <button
                onClick={handleDelete}
                disabled={deleting}
                className="px-3 py-1.5 bg-red-500 text-white text-xs font-medium rounded-lg hover:bg-red-600 transition-colors"
              >
                {deleting ? 'Deleting...' : 'Confirm'}
              </button>
              <button
                onClick={() => setConfirmDelete(false)}
                className="px-3 py-1.5 bg-slate-100 text-slate-600 text-xs font-medium rounded-lg hover:bg-slate-200 transition-colors"
              >
                Cancel
              </button>
            </div>
          )}
        </div>
      </div>

      {sendMsg && (
        <div className={`mb-4 flex items-center gap-2 p-3.5 rounded-xl border ${
          sendMsg.includes('success')
            ? 'bg-green-50 border-green-100 text-green-700'
            : 'bg-red-50 border-red-100 text-red-600'
        }`}>
          {sendMsg.includes('success') && <CheckCircle className="w-4 h-4 shrink-0" />}
          <p className="text-sm">{sendMsg}</p>
        </div>
      )}

      {/* Invoice card */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        {/* Header */}
        <div className="bg-slate-900 px-8 py-6">
          <div className="flex items-start justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 bg-blue-600 rounded-xl flex items-center justify-center">
                <FileText className="w-5 h-5 text-white" />
              </div>
              <div>
                <p className="text-slate-400 text-xs font-medium uppercase tracking-wide">Invoice</p>
                <p className="text-white font-bold text-lg">#{invoice.invoice_number}</p>
              </div>
            </div>
            <StatusBadge status={invoice.status} />
          </div>
        </div>

        <div className="p-8">
          {/* Meta */}
          <div className="grid sm:grid-cols-3 gap-6 mb-8 pb-8 border-b border-slate-100">
            <div>
              <p className="text-xs text-slate-400 font-medium uppercase tracking-wide mb-1.5">Bill To</p>
              <div className="flex items-start gap-2 text-sm text-slate-600 mb-1">
                <User className="w-3.5 h-3.5 mt-0.5 text-slate-400 shrink-0" />
                <span className="font-semibold text-slate-900">{invoice.clients?.name}</span>
              </div>
              <div className="flex items-center gap-2 text-sm text-slate-500 mb-1">
                <Mail className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                <span>{invoice.clients?.email}</span>
              </div>
              {invoice.clients?.address && (
                <div className="flex items-start gap-2 text-sm text-slate-500">
                  <MapPin className="w-3.5 h-3.5 mt-0.5 text-slate-400 shrink-0" />
                  <span>{invoice.clients.address}</span>
                </div>
              )}
            </div>
            <div>
              <p className="text-xs text-slate-400 font-medium uppercase tracking-wide mb-1.5">Issued</p>
              <div className="flex items-center gap-2 text-sm text-slate-700">
                <Calendar className="w-3.5 h-3.5 text-slate-400" />
                {formatDate(invoice.created_at)}
              </div>
            </div>
            <div>
              <p className="text-xs text-slate-400 font-medium uppercase tracking-wide mb-1.5">Due Date</p>
              <div className="flex items-center gap-2 text-sm text-slate-700">
                <Calendar className="w-3.5 h-3.5 text-slate-400" />
                {formatDate(invoice.due_date)}
              </div>
              {invoice.paid_at && (
                <div className="mt-2">
                  <p className="text-xs text-slate-400 font-medium uppercase tracking-wide mb-1">Paid On</p>
                  <div className="flex items-center gap-2 text-sm text-green-600 font-medium">
                    <CheckCircle className="w-3.5 h-3.5" />
                    {formatDate(invoice.paid_at)}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Line items */}
          <div className="mb-8">
            <div className="grid grid-cols-[1fr_80px_120px_120px] gap-4 text-xs font-semibold text-slate-500 uppercase tracking-wide pb-3 border-b border-slate-100">
              <span>Description</span>
              <span className="text-right">Qty</span>
              <span className="text-right">Unit Price</span>
              <span className="text-right">Amount</span>
            </div>
            {invoice.invoice_items.map(item => (
              <div key={item.id} className="grid grid-cols-[1fr_80px_120px_120px] gap-4 py-3 border-b border-slate-50">
                <span className="text-sm text-slate-700">{item.description}</span>
                <span className="text-sm text-slate-500 text-right tabular-nums">{item.quantity}</span>
                <span className="text-sm text-slate-500 text-right tabular-nums">{formatCurrency(item.unit_price)}</span>
                <span className="text-sm font-medium text-slate-900 text-right tabular-nums">{formatCurrency(item.quantity * item.unit_price)}</span>
              </div>
            ))}
            <div className="flex justify-end mt-4">
              <div className="w-64">
                <div className="flex justify-between items-center py-2 border-t-2 border-slate-900">
                  <span className="font-bold text-slate-900">Total</span>
                  <span className="font-bold text-xl text-slate-900 tabular-nums">{formatCurrency(total)}</span>
                </div>
              </div>
            </div>
          </div>

          {/* Notes */}
          {invoice.notes && (
            <div className="mb-8 p-4 bg-slate-50 rounded-xl">
              <p className="text-xs text-slate-400 font-medium uppercase tracking-wide mb-1">Notes</p>
              <p className="text-sm text-slate-600">{invoice.notes}</p>
            </div>
          )}

          {/* Payment link */}
          {invoice.status !== 'paid' && invoice.status !== 'cancelled' && (
            <div className="p-4 bg-blue-50 border border-blue-100 rounded-xl">
              <p className="text-xs font-semibold text-blue-700 uppercase tracking-wide mb-2">Payment Link</p>
              <div className="flex items-center gap-3">
                <input
                  readOnly
                  value={paymentLink}
                  className="flex-1 text-xs text-blue-600 bg-transparent outline-none truncate"
                />
                <button
                  onClick={copyLink}
                  className="flex items-center gap-1.5 px-3 py-1.5 bg-blue-600 text-white text-xs font-medium rounded-lg hover:bg-blue-700 transition-colors shrink-0"
                >
                  {copied ? <CheckCircle className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  {copied ? 'Copied!' : 'Copy'}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
