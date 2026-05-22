import { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import type { InvoiceWithClient } from '../lib/database.types';
import { FileText, CheckCircle, Calendar, CreditCard, User, MapPin, Mail, Loader } from 'lucide-react';

function formatCurrency(amount: number) {
  return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(amount);
}

function formatDate(date: string | null) {
  if (!date) return '—';
  return new Date(date).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });
}

interface Props {
  invoiceId: string;
}

export default function PublicInvoicePage({ invoiceId }: Props) {
  const [invoice, setInvoice] = useState<InvoiceWithClient | null>(null);
  const [loading, setLoading] = useState(true);
  const [paying, setPaying] = useState(false);
  const [payError, setPayError] = useState('');

  useEffect(() => {
    supabase
      .from('invoices')
      .select('*, clients(*), invoice_items(*)')
      .eq('id', invoiceId)
      .maybeSingle()
      .then(({ data }) => {
        setInvoice(data as InvoiceWithClient);
        setLoading(false);
      });
  }, [invoiceId]);

  const total = invoice?.invoice_items?.reduce((sum, i) => sum + i.quantity * i.unit_price, 0) ?? 0;

  const handlePay = async () => {
    setPaying(true);
    setPayError('');
    try {
      const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
      const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

      const res = await fetch(`${supabaseUrl}/functions/v1/create-checkout`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Apikey': supabaseAnonKey,
          'Authorization': `Bearer ${supabaseAnonKey}`,
        },
        body: JSON.stringify({ invoice_id: invoiceId }),
      });

      const data = await res.json();
      if (data.url) {
        window.location.href = data.url;
      } else {
        setPayError(data.error || 'Failed to create payment session. Stripe may not be configured.');
      }
    } catch {
      setPayError('Failed to connect to payment service');
    } finally {
      setPaying(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center">
        <div className="w-8 h-8 border-2 border-blue-600 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (!invoice) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
        <div className="text-center">
          <FileText className="w-12 h-12 text-slate-300 mx-auto mb-3" />
          <p className="text-slate-600 font-medium">Invoice not found</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-slate-100">
      {/* Header */}
      <div className="bg-white border-b border-slate-200 px-4 py-4">
        <div className="max-w-2xl mx-auto flex items-center gap-2">
          <div className="w-8 h-8 bg-blue-600 rounded-lg flex items-center justify-center">
            <FileText className="w-4 h-4 text-white" />
          </div>
          <span className="font-bold text-slate-900">InvoiceFlow</span>
        </div>
      </div>

      <div className="max-w-2xl mx-auto px-4 py-8">
        {/* Status banner */}
        {invoice.status === 'paid' && (
          <div className="flex items-center gap-3 p-4 bg-green-50 border border-green-200 rounded-2xl mb-6">
            <CheckCircle className="w-5 h-5 text-green-600 shrink-0" />
            <div>
              <p className="font-semibold text-green-800">Invoice Paid</p>
              <p className="text-sm text-green-600">Payment received on {formatDate(invoice.paid_at)}</p>
            </div>
          </div>
        )}

        {/* Invoice card */}
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
          {/* Header */}
          <div className="bg-slate-900 px-6 py-5">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-slate-400 text-xs font-medium uppercase tracking-wide">Invoice</p>
                <p className="text-white font-bold text-xl">#{invoice.invoice_number}</p>
              </div>
              <div className="text-right">
                <p className="text-slate-400 text-xs font-medium uppercase tracking-wide">Amount Due</p>
                <p className="text-white font-bold text-2xl tabular-nums">{formatCurrency(total)}</p>
              </div>
            </div>
          </div>

          <div className="p-6">
            {/* Client & dates */}
            <div className="grid sm:grid-cols-2 gap-5 mb-6 pb-6 border-b border-slate-100">
              <div>
                <p className="text-xs text-slate-400 font-medium uppercase tracking-wide mb-2">Bill To</p>
                <div className="flex items-center gap-2 text-sm text-slate-700 mb-1 font-semibold">
                  <User className="w-3.5 h-3.5 text-slate-400" />
                  {invoice.clients?.name}
                </div>
                <div className="flex items-center gap-2 text-sm text-slate-500 mb-1">
                  <Mail className="w-3.5 h-3.5 text-slate-400" />
                  {invoice.clients?.email}
                </div>
                {invoice.clients?.address && (
                  <div className="flex items-start gap-2 text-sm text-slate-500">
                    <MapPin className="w-3.5 h-3.5 text-slate-400 mt-0.5" />
                    {invoice.clients.address}
                  </div>
                )}
              </div>
              <div className="space-y-3">
                <div>
                  <p className="text-xs text-slate-400 font-medium uppercase tracking-wide mb-1">Issued</p>
                  <div className="flex items-center gap-2 text-sm text-slate-700">
                    <Calendar className="w-3.5 h-3.5 text-slate-400" />
                    {formatDate(invoice.created_at)}
                  </div>
                </div>
                {invoice.due_date && (
                  <div>
                    <p className="text-xs text-slate-400 font-medium uppercase tracking-wide mb-1">Due Date</p>
                    <div className="flex items-center gap-2 text-sm text-slate-700">
                      <Calendar className="w-3.5 h-3.5 text-slate-400" />
                      {formatDate(invoice.due_date)}
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Line items */}
            <div className="mb-6">
              <div className="grid grid-cols-[1fr_60px_100px_100px] gap-3 text-xs font-semibold text-slate-400 uppercase tracking-wide pb-2 border-b border-slate-100">
                <span>Description</span>
                <span className="text-right">Qty</span>
                <span className="text-right">Price</span>
                <span className="text-right">Total</span>
              </div>
              {invoice.invoice_items.map(item => (
                <div key={item.id} className="grid grid-cols-[1fr_60px_100px_100px] gap-3 py-3 border-b border-slate-50 text-sm">
                  <span className="text-slate-700">{item.description}</span>
                  <span className="text-right text-slate-500 tabular-nums">{item.quantity}</span>
                  <span className="text-right text-slate-500 tabular-nums">{formatCurrency(item.unit_price)}</span>
                  <span className="text-right font-medium text-slate-900 tabular-nums">{formatCurrency(item.quantity * item.unit_price)}</span>
                </div>
              ))}
              <div className="flex justify-end mt-3 pt-3 border-t-2 border-slate-900">
                <div className="flex items-center gap-8">
                  <span className="font-bold text-slate-900">Total Due</span>
                  <span className="font-bold text-xl text-slate-900 tabular-nums">{formatCurrency(total)}</span>
                </div>
              </div>
            </div>

            {/* Notes */}
            {invoice.notes && (
              <div className="mb-6 p-4 bg-slate-50 rounded-xl">
                <p className="text-xs text-slate-400 font-medium uppercase tracking-wide mb-1">Notes</p>
                <p className="text-sm text-slate-600">{invoice.notes}</p>
              </div>
            )}

            {/* Pay button */}
            {invoice.status !== 'paid' && invoice.status !== 'cancelled' && (
              <div>
                {payError && (
                  <div className="mb-3 p-3 bg-red-50 border border-red-100 rounded-xl text-sm text-red-600">
                    {payError}
                  </div>
                )}
                <button
                  onClick={handlePay}
                  disabled={paying}
                  className="w-full flex items-center justify-center gap-2 py-4 bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white font-semibold rounded-xl transition-all shadow-md hover:shadow-lg active:scale-[0.99] text-base"
                >
                  {paying ? (
                    <>
                      <Loader className="w-5 h-5 animate-spin" />
                      Redirecting to payment...
                    </>
                  ) : (
                    <>
                      <CreditCard className="w-5 h-5" />
                      Pay {formatCurrency(total)} with Card
                    </>
                  )}
                </button>
                <p className="text-center text-xs text-slate-400 mt-3">
                  Secure payment powered by Stripe
                </p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
