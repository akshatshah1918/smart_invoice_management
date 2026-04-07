import React, { useEffect, useState, useMemo } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { Layout } from '../../components/layout/Layout';
import { api } from '../../lib/api';
import { useToast } from '../../components/ui/ToastContext';
import { ArrowLeft, Download, IndianRupee, FileText, Eye } from 'lucide-react';
import { Badge } from '../../components/ui/Badge';
import { DataTable } from '../../components/ui/DataTable';

// Types
type TransactionType = 'INVOICE' | 'PAYMENT';

type LedgerRow = {
  id: string; // Virtual ID (INV-x / PAY-x)
  date: string;
  type: TransactionType;
  ref: string;
  debit: number;
  credit: number;
  balance: number;
};

type InvoiceStatusType = 'PAID' | 'PARTIAL' | 'UNPAID' | 'DRAFT' | 'OVERDUE';

type InvoiceRow = {
  id: number;
  invoiceNumber: string;
  date: string;
  total: number;
  paidAmount: number;
  balance: number;
  status: InvoiceStatusType;
};

type PaymentRow = {
  id: number;
  paymentDate: string;
  invoiceNo: string;
  paidAmount: number;
  remainingBalance: number;
  method: string;
  reference: string;
  invoiceId: number;
};

type BuyerInfo = {
  id: number;
  name: string;
  email?: string;
  contact?: string;
  gstin?: string;
  location?: string;
};

const formatDate = (iso: string) => {
  try {
    return new Date(iso).toLocaleDateString('en-IN', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    });
  } catch {
    return '—';
  }
};

const formatCurrency = (val: number | string) =>
  new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
  }).format(Number(val) || 0);

export const BuyerDetailsPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { showToast } = useToast();

  const [buyer, setBuyer] = useState<BuyerInfo | null>(null);
  const [ledger, setLedger] = useState<LedgerRow[]>([]);
  const [invoices, setInvoices] = useState<InvoiceRow[]>([]);
  const [payments, setPayments] = useState<PaymentRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingInvoices, setLoadingInvoices] = useState(false);
  const [loadingPayments, setLoadingPayments] = useState(false);
  const [activeTab, setActiveTab] = useState<'LEDGER' | 'INVOICES' | 'PAYMENTS'>('LEDGER');

  // Ledger Pagination
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [ledgerSearch, setLedgerSearch] = useState('');

  const [invPage, setInvPage] = useState(1);
  const [invPageSize, setInvPageSize] = useState(10);
  const [invoiceSearch, setInvoiceSearch] = useState('');

  const [payPage, setPayPage] = useState(1);
  const [payPageSize, setPayPageSize] = useState(10);
  const [paymentSearch, setPaymentSearch] = useState('');

  useEffect(() => {
    const fetchData = async () => {
      setLoading(true);
      try {
        const [buyerRes, ledgerRes] = await Promise.all([
          api.get(`/buyers/${id}`),
          api.get(`/buyers/${id}/ledger`),
        ]);
        setBuyer(buyerRes.data);
        setLedger(ledgerRes.data);
      } catch (err: any) {
        showToast(err.response?.data?.message || 'Failed to fetch buyer details', 'error');
      } finally {
        setLoading(false);
      }
    };
    if (id) fetchData();
  }, [id, showToast]);

  useEffect(() => {
    if (!id) return;
    if (activeTab === 'INVOICES' && invoices.length === 0) {
      setLoadingInvoices(true);
      api.get(`/buyers/${id}/invoices`)
        .then(res => setInvoices(res.data))
        .catch(err => showToast(err.response?.data?.message || 'Failed to fetch invoices', 'error'))
        .finally(() => setLoadingInvoices(false));
    } else if (activeTab === 'PAYMENTS' && payments.length === 0) {
      setLoadingPayments(true);
      api.get(`/buyers/${id}/payments`)
        .then(res => setPayments(res.data))
        .catch(err => showToast(err.response?.data?.message || 'Failed to fetch payments', 'error'))
        .finally(() => setLoadingPayments(false));
    }
  }, [id, activeTab, invoices.length, payments.length, showToast]);

  const filteredLedger = useMemo(() => {
    if (!ledgerSearch) return ledger;
    const lower = ledgerSearch.toLowerCase();
    return ledger.filter(r => 
      r.ref.toLowerCase().includes(lower) || 
      r.type.toLowerCase().includes(lower) ||
      formatDate(r.date).toLowerCase().includes(lower)
    );
  }, [ledger, ledgerSearch]);

  const currentLedgerPageData = useMemo(() => {
    const startIndex = (page - 1) * pageSize;
    return filteredLedger.slice(startIndex, startIndex + pageSize);
  }, [filteredLedger, page, pageSize]);

  const filteredInvoices = useMemo(() => {
    if (!invoiceSearch) return invoices;
    const lower = invoiceSearch.toLowerCase();
    return invoices.filter(r => 
      r.invoiceNumber.toLowerCase().includes(lower) || 
      r.status.toLowerCase().includes(lower) ||
      formatDate(r.date).toLowerCase().includes(lower)
    );
  }, [invoices, invoiceSearch]);

  const currentInvoicesPageData = useMemo(() => {
    const startIndex = (invPage - 1) * invPageSize;
    return filteredInvoices.slice(startIndex, startIndex + invPageSize);
  }, [filteredInvoices, invPage, invPageSize]);

  const filteredPayments = useMemo(() => {
    if (!paymentSearch) return payments;
    const lower = paymentSearch.toLowerCase();
    return payments.filter(r => 
      r.invoiceNo.toLowerCase().includes(lower) || 
      (r.method && r.method.toLowerCase().includes(lower)) ||
      (r.reference && r.reference.toLowerCase().includes(lower)) ||
      formatDate(r.paymentDate).toLowerCase().includes(lower)
    );
  }, [payments, paymentSearch]);

  const currentPaymentsPageData = useMemo(() => {
    const startIndex = (payPage - 1) * payPageSize;
    return filteredPayments.slice(startIndex, startIndex + payPageSize);
  }, [filteredPayments, payPage, payPageSize]);

  const outstandingBalance = useMemo(() => {
    if (!ledger.length) return 0;
    return ledger[ledger.length - 1].balance;
  }, [ledger]);

  const handleExportCsv = () => {
    if (!ledger.length) return;
    const headers = ['Date', 'Type', 'Ref No', 'Debit', 'Credit', 'Balance'];
    const rows = ledger.map(r => [
      formatDate(r.date),
      r.type,
      r.ref,
      r.debit.toString(),
      r.credit.toString(),
      r.balance.toString(),
    ]);
    const csvContent = [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `${buyer?.name || 'Buyer'}_Ledger.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  if (loading && !buyer) {
    return (
      <Layout>
        <div className="flex justify-center p-12 text-slate-400 text-sm">Loading details...</div>
      </Layout>
    );
  }

  if (!buyer) {
    return (
      <Layout>
        <div className="flex justify-center p-12 text-red-500 text-sm">Buyer not found</div>
      </Layout>
    );
  }

  return (
    <Layout>
      <div className="space-y-6">
        {/* ── Header ── */}
        <div className="flex items-center gap-4">
          <button
            onClick={() => navigate('/buyers')}
            className="p-2 rounded-lg text-slate-400 hover:bg-slate-100 transition-colors"
          >
            <ArrowLeft size={20} />
          </button>
          <div>
            <h2 className="text-xl font-bold text-slate-800">{buyer.name}</h2>
            <div className="flex items-center gap-3 mt-1 text-xs text-slate-500">
              {buyer.email && <span>{buyer.email}</span>}
              {buyer.contact && (
                <>
                  <span>•</span>
                  <span>{buyer.contact}</span>
                </>
              )}
              {buyer.gstin && (
                <>
                  <span>•</span>
                  <Badge label={`GSTIN: ${buyer.gstin}`} variant="purple" />
                </>
              )}
            </div>
          </div>
        </div>

        {/* ── Tabs ── */}
        <div className="flex gap-1 border-b border-slate-200">
          {(['LEDGER', 'INVOICES', 'PAYMENTS'] as const).map(tab => (
            <button
              key={tab}
              onClick={() => setActiveTab(tab)}
              className={`px-4 py-2 text-sm font-medium border-b-2 transition-colors ${
                activeTab === tab
                  ? 'border-primary-600 text-primary-600'
                  : 'border-transparent text-slate-500 hover:text-slate-800'
              }`}
            >
              {tab.charAt(0) + tab.slice(1).toLowerCase()}
            </button>
          ))}
        </div>

        {/* ── Content ── */}
        {activeTab === 'LEDGER' && (
          <div className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-5 rounded-xl border border-slate-100 shadow-sm">
              <div className="flex items-center gap-4">
                <div className={`p-3 rounded-full ${outstandingBalance > 0 ? 'bg-amber-100 text-amber-600' : 'bg-emerald-100 text-emerald-600'}`}>
                  <IndianRupee size={24} />
                </div>
                <div>
                  <p className="text-sm font-medium text-slate-500">Outstanding Balance</p>
                  <p className={`text-2xl font-bold ${outstandingBalance > 0 ? 'text-amber-600' : outstandingBalance < 0 ? 'text-emerald-600' : 'text-slate-800'}`}>
                    {formatCurrency(Math.abs(outstandingBalance))}
                    {outstandingBalance > 0 && <span className="text-xs ml-1 text-slate-500">(To Receive)</span>}
                    {outstandingBalance < 0 && <span className="text-xs ml-1 text-slate-500">(Advance)</span>}
                  </p>
                </div>
              </div>
              <button
                onClick={handleExportCsv}
                className="flex items-center gap-2 px-4 py-2 rounded-lg bg-slate-100 text-slate-700 hover:bg-slate-200 transition-colors text-sm font-medium border border-slate-200"
              >
                <Download size={16} /> Export CSV
              </button>
            </div>

            <DataTable<LedgerRow>
              columns={[
                {
                  key: 'date',
                  header: 'Date',
                  render: row => <span className="text-slate-700">{formatDate(row.date)}</span>,
                },
                {
                  key: 'type',
                  header: 'Type',
                  render: row => (
                    <Badge
                      label={row.type}
                      variant={row.type === 'INVOICE' ? 'blue' : 'green'}
                    />
                  ),
                },
                {
                  key: 'ref',
                  header: 'Ref No',
                  render: row => <span className="font-medium text-slate-800">{row.ref}</span>,
                },
                {
                  key: 'debit',
                  header: 'Debit (+)',
                  render: row => row.debit > 0 ? <span className="text-red-600 font-medium">{formatCurrency(row.debit)}</span> : '—',
                },
                {
                  key: 'credit',
                  header: 'Credit (-)',
                  render: row => row.credit > 0 ? <span className="text-emerald-600 font-medium">{formatCurrency(row.credit)}</span> : '—',
                },
                {
                  key: 'balance',
                  header: 'Running Balance',
                  render: row => <span className="font-bold text-slate-800">{formatCurrency(row.balance)}</span>,
                },
              ]}
              data={currentLedgerPageData}
              total={filteredLedger.length}
              page={page}
              pageSize={pageSize}
              onPageChange={setPage}
              onPageSizeChange={v => { setPageSize(v); setPage(1); }}
              onSearchChange={v => { setLedgerSearch(v); setPage(1); }}
              showArchived={false}
              onShowArchivedChange={() => {}}
            />
          </div>
        )}

        {activeTab === 'INVOICES' && (
          <div className="space-y-4">
            <DataTable<InvoiceRow>
              columns={[
                {
                  key: 'date',
                  header: 'Date',
                  render: row => <span className="text-slate-700">{formatDate(row.date)}</span>,
                },
                {
                  key: 'invoiceNumber',
                  header: 'Invoice No',
                  render: row => (
                    <button
                      onClick={() => navigate(`/invoices/${row.id}`)}
                      className="font-medium text-primary-600 hover:text-primary-700 hover:underline"
                    >
                      {row.invoiceNumber}
                    </button>
                  ),
                },
                {
                  key: 'total',
                  header: 'Total',
                  render: row => <span className="font-medium text-slate-800">{formatCurrency(row.total)}</span>,
                },
                {
                  key: 'balance',
                  header: 'Balance',
                  render: row => <span className="font-medium text-slate-800">{formatCurrency(row.balance)}</span>,
                },
                {
                  key: 'status',
                  header: 'Status',
                  render: row => (
                    <Badge
                      label={row.status}
                      variant={
                        row.status === 'PAID'
                          ? 'green'
                          : row.status === 'PARTIAL'
                          ? 'amber'
                          : row.status === 'UNPAID'
                          ? 'red'
                          : 'gray'
                      }
                    />
                  ),
                },
                {
                  key: 'action',
                  header: 'Action',
                  render: row => (
                    <button
                      onClick={() => navigate(`/invoices/${row.id}`)}
                      className="p-1.5 text-slate-400 hover:text-primary-600 hover:bg-primary-50 rounded-lg transition-colors"
                      title="View Invoice"
                    >
                      <Eye size={18} />
                    </button>
                  ),
                },
              ]}
              data={currentInvoicesPageData}
              total={filteredInvoices.length}
              page={invPage}
              pageSize={invPageSize}
              onPageChange={setInvPage}
              onPageSizeChange={v => { setInvPageSize(v); setInvPage(1); }}
              onSearchChange={v => { setInvoiceSearch(v); setInvPage(1); }}
              showArchived={false}
              onShowArchivedChange={() => {}}
            />
          </div>
        )}

        {activeTab === 'PAYMENTS' && (
          <div className="space-y-4">
            <DataTable<PaymentRow>
              columns={[
                {
                  key: 'paymentDate',
                  header: 'Payment Date',
                  render: row => <span className="text-slate-700">{formatDate(row.paymentDate)}</span>,
                },
                {
                  key: 'invoiceNo',
                  header: 'Invoice No',
                  render: row => <span className="font-medium text-slate-800">{row.invoiceNo}</span>,
                },
                {
                  key: 'paidAmount',
                  header: 'Paid Amount',
                  render: row => <span className="font-medium text-emerald-600">{formatCurrency(row.paidAmount)}</span>,
                },
                {
                  key: 'remainingBalance',
                  header: 'Remaining Balance',
                  render: row => <span className="font-medium text-slate-800">{formatCurrency(row.remainingBalance)}</span>,
                },
                {
                  key: 'method',
                  header: 'Method',
                  render: row => <span className="text-slate-600">{row.method || '—'}</span>,
                },
                {
                  key: 'reference',
                  header: 'Reference',
                  render: row => <span className="text-slate-600">{row.reference || '—'}</span>,
                },
                {
                  key: 'action',
                  header: 'Action',
                  render: row => (
                    <button
                      onClick={() => navigate(`/invoices/${row.invoiceId}`)}
                      className="p-1.5 text-slate-400 hover:text-primary-600 hover:bg-primary-50 rounded-lg transition-colors"
                      title="View Invoice"
                    >
                      <Eye size={18} />
                    </button>
                  ),
                },
              ]}
              data={currentPaymentsPageData}
              total={filteredPayments.length}
              page={payPage}
              pageSize={payPageSize}
              onPageChange={setPayPage}
              onPageSizeChange={v => { setPayPageSize(v); setPayPage(1); }}
              onSearchChange={v => { setPaymentSearch(v); setPayPage(1); }}
              showArchived={false}
              onShowArchivedChange={() => {}}
            />
          </div>
        )}

      </div>
    </Layout>
  );
};
