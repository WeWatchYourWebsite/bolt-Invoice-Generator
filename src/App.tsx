import { useState, useEffect } from 'react';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import AuthPage from './pages/AuthPage';
import Layout from './components/Layout';
import Dashboard from './pages/Dashboard';
import ClientsPage from './pages/ClientsPage';
import InvoicesPage from './pages/InvoicesPage';
import NewInvoicePage from './pages/NewInvoicePage';
import InvoiceDetailPage from './pages/InvoiceDetailPage';
import SettingsPage from './pages/SettingsPage';
import PublicInvoicePage from './pages/PublicInvoicePage';

type Page =
  | 'dashboard'
  | 'invoices'
  | 'clients'
  | 'new-invoice'
  | 'edit-invoice'
  | 'invoice-detail'
  | 'settings';

function AppInner() {
  const { user, loading } = useAuth();
  const [page, setPage] = useState<Page>('dashboard');
  const [pageParams, setPageParams] = useState<Record<string, string>>({});

  // Check for public invoice view via URL param
  const urlParams = new URLSearchParams(window.location.search);
  const publicInvoiceId = urlParams.get('invoice');

  // Check for Stripe success/cancel redirect
  useEffect(() => {
    const sessionId = urlParams.get('session_id');
    const cancelled = urlParams.get('cancelled');
    if (sessionId || cancelled) {
      // Clear URL params
      window.history.replaceState({}, '', window.location.pathname);
    }
  }, []);

  const navigate = (newPage: string, params?: Record<string, string>) => {
    setPage(newPage as Page);
    setPageParams(params ?? {});
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center">
        <div className="w-8 h-8 border-2 border-blue-600 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  // Public invoice view (no auth required)
  if (publicInvoiceId) {
    return <PublicInvoicePage invoiceId={publicInvoiceId} />;
  }

  if (!user) {
    return <AuthPage />;
  }

  const renderPage = () => {
    switch (page) {
      case 'dashboard':
        return <Dashboard onNavigate={navigate} />;
      case 'invoices':
        return <InvoicesPage onNavigate={navigate} />;
      case 'clients':
        return <ClientsPage />;
      case 'new-invoice':
        return <NewInvoicePage onNavigate={navigate} />;
      case 'edit-invoice':
        return <NewInvoicePage editInvoiceId={pageParams.id} onNavigate={navigate} />;
      case 'invoice-detail':
        return <InvoiceDetailPage invoiceId={pageParams.id} onNavigate={navigate} />;
      case 'settings':
        return <SettingsPage />;
      default:
        return <Dashboard onNavigate={navigate} />;
    }
  };

  return (
    <Layout currentPage={page} onNavigate={navigate}>
      {renderPage()}
    </Layout>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <AppInner />
    </AuthProvider>
  );
}
