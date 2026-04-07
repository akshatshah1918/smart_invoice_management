import React, { useState, useEffect, useCallback, useRef } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Layout } from '../../components/layout/Layout';
import { api } from '../../lib/api';
import { useToast } from '../../components/ui/ToastContext';
import { Plus, Trash2, ChevronDown, Upload, X, Printer, CheckCircle, MessageSquare } from 'lucide-react';

// ─── Types ───────────────────────────────────────────────────────────────────

type PaymentType = 'CASH' | 'CARD' | 'UPI' | 'BANK_TRANSFER' | 'CHEQUE' | 'CREDIT';
type PaymentMethod = 'CASH' | 'CARD' | 'UPI' | 'BANK_TRANSFER' | 'CHEQUE';

type Buyer = { id: number; name: string; email?: string; contact?: string; gstin?: string; location?: string; addressLine1?: string; addressLine2?: string; city?: string; state?: string; pincode?: string; country?: string; };
type Product = { id: number; name: string; sku: string; price: number; hsnSac?: string; gstRate?: number };

type LineItem = {
  key: string;
  productId?: number;
  name: string;
  qty: number;
  unitPrice: number;
  discount: number;
  taxPercent: number;
  total: number;
};

type ExtraCharge = { key: string; name: string; amount: number };

type InvoiceFormData = {
  buyerId: number | null;
  paymentType: PaymentType;
  invoiceDate: string;
  dueDate: string;
  deliveryDate: string;
  referenceNumber: string;
  notes: string;
  enableNotes: boolean;
  signatureUrl: string;
  items: LineItem[];
  extraCharges: ExtraCharge[];
  initialPayment?: { amount: number; method: PaymentMethod; reference?: string } | null;
};

// ─── Helpers ─────────────────────────────────────────────────────────────────

const genKey = () => Math.random().toString(36).slice(2);

const computeItemTotal = (item: Omit<LineItem, 'key' | 'total'>): number => {
  const base = item.qty * item.unitPrice;
  const afterDiscount = base - (base * item.discount) / 100;
  const withTax = afterDiscount + (afterDiscount * item.taxPercent) / 100;
  return parseFloat(withTax.toFixed(2));
};

const fmt = (n: number) =>
  new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', minimumFractionDigits: 2 }).format(n);

const today = () => new Date().toISOString().split('T')[0];

const EMPTY_FORM: InvoiceFormData = {
  buyerId: null,
  paymentType: 'CASH',
  invoiceDate: today(),
  dueDate: '',
  deliveryDate: '',
  referenceNumber: '',
  notes: '',
  enableNotes: false,
  signatureUrl: '',
  items: [],
  extraCharges: [],
  initialPayment: null,
};

const PAYMENT_TYPES: { label: string; value: PaymentType }[] = [
  { label: 'Cash', value: 'CASH' },
  { label: 'Card', value: 'CARD' },
  { label: 'UPI', value: 'UPI' },
  { label: 'Bank Transfer', value: 'BANK_TRANSFER' },
  { label: 'Cheque', value: 'CHEQUE' },
  { label: 'Credit', value: 'CREDIT' },
];

// ─── Reusable Form Building Blocks ───────────────────────────────────────────

const SectionHeading: React.FC<{ title: string; subtitle?: string }> = ({ title, subtitle }) => (
  <div className="flex items-center gap-3 mb-4">
    <div>
      <h3 className="text-sm font-semibold text-slate-700">{title}</h3>
      {subtitle && <p className="text-xs text-slate-400">{subtitle}</p>}
    </div>
    <div className="flex-1 h-px bg-slate-100" />
  </div>
);

const FormField: React.FC<{
  label: string;
  required?: boolean;
  error?: string;
  children: React.ReactNode;
  className?: string;
}> = ({ label, required, error, children, className = '' }) => (
  <div className={`space-y-1 ${className}`}>
    <label className="block text-xs font-medium text-slate-600">
      {label}{required && <span className="text-red-500 ml-0.5">*</span>}
    </label>
    {children}
    {error && <p className="text-xs text-red-500">{error}</p>}
  </div>
);

const inputCls = "w-full px-3 py-2 rounded-lg border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-100 focus:border-indigo-400 transition-colors";
const selectCls = `${inputCls} bg-white`;

// ─── Async Buyer Search ───────────────────────────────────────────────────────

const BuyerSearch: React.FC<{
  value: Buyer | null;
  onChange: (b: Buyer | null) => void;
}> = ({ value, onChange }) => {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<Buyer[]>([]);
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>();
  const wrapRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  const search = useCallback(async (q: string) => {
    setLoading(true);
    try {
      const res = await api.get<{ data: Buyer[] }>('/buyers', { params: { search: q, limit: 8 } });
      setResults(res.data.data);
    } finally { setLoading(false); }
  }, []);

  const handleInput = (v: string) => {
    setQuery(v);
    setOpen(true);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => search(v), 300);
  };

  const select = (b: Buyer) => {
    onChange(b);
    setQuery('');
    setResults([]);
    setOpen(false);
  };

  const clear = () => { onChange(null); setQuery(''); };

  return (
    <div ref={wrapRef} className="relative">
      {value ? (
        <div className="flex items-center gap-2 px-3 py-2 rounded-lg border border-indigo-200 bg-indigo-50">
          <div className="flex-1">
            <div className="text-sm font-medium text-indigo-800">{value.name}</div>
            {value.email && <div className="text-xs text-indigo-500">{value.email}</div>}
          </div>
          <button onClick={clear} className="text-indigo-400 hover:text-indigo-600 transition-colors"><X size={14} /></button>
        </div>
      ) : (
        <div className="relative flex-1">
          <input
            value={query}
            onChange={e => handleInput(e.target.value)}
            onFocus={() => { setOpen(true); search(''); }}
            placeholder="Search customer by name or email…"
            className={`${inputCls} pr-8`}
          />
          <ChevronDown size={14} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
          
          {open && (
            <div className="absolute z-20 mt-1 w-full bg-white rounded-xl shadow-lg border border-slate-100 overflow-hidden max-h-48 overflow-y-auto">
              {loading && <div className="px-4 py-3 text-xs text-slate-400">Searching…</div>}
              {!loading && results.length === 0 && (
                <div className="px-4 py-3 text-xs text-slate-400">No customers found</div>
              )}
              {results.map(b => (
                <button
                  key={b.id}
                  onClick={() => select(b)}
                  className="w-full text-left px-4 py-2.5 hover:bg-indigo-50 transition-colors"
                >
                  <div className="text-sm font-medium text-slate-800">{b.name}</div>
                  {b.email && <div className="text-xs text-slate-400">{b.email}</div>}
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};

// ─── Product Search Dropdown ─────────────────────────────────────────────────

const ProductSearch: React.FC<{
  onSelect: (p: Product) => void;
  usedIds: Set<number>;
}> = ({ onSelect, usedIds }) => {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<Product[]>([]);
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>();
  const wrapRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  const search = useCallback(async (q: string) => {
    setLoading(true);
    try {
      const res = await api.get<{ data: Product[] }>('/products', { params: { search: q, limit: 8 } });
      setResults(res.data.data.filter(p => !usedIds.has(p.id)));
    } finally { setLoading(false); }
  }, [usedIds]);

  const handleInput = (v: string) => {
    setQuery(v);
    setOpen(true);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => search(v), 300);
  };

  const select = (p: Product) => {
    onSelect(p);
    setQuery('');
    setResults([]);
    setOpen(false);
  };

  return (
    <div ref={wrapRef} className="relative">
      <div className="flex items-center gap-2">
        <div className="relative flex-1">
          <input
            value={query}
            onChange={e => handleInput(e.target.value)}
            onFocus={() => { setOpen(true); search(''); }}
            placeholder="Search and add product…"
            className={`${inputCls} pr-8`}
          />
          <ChevronDown size={14} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
        </div>
        <button
          onClick={() => {
            const item: LineItem = { key: genKey(), name: 'Custom Item', qty: 1, unitPrice: 0, discount: 0, taxPercent: 0, total: 0 };
            onSelect({ id: 0, name: '', sku: '', price: 0 });
          }}
          type="button"
          className="px-3 py-2 rounded-lg text-xs border border-slate-200 text-slate-600 hover:bg-slate-50 whitespace-nowrap transition-colors"
        >
          + Custom
        </button>
      </div>
      {open && (
        <div className="absolute z-20 mt-1 w-full bg-white rounded-xl shadow-lg border border-slate-100 overflow-hidden max-h-48 overflow-y-auto">
          {loading && <div className="px-4 py-3 text-xs text-slate-400">Searching…</div>}
          {!loading && results.length === 0 && (
            <div className="px-4 py-3 text-xs text-slate-400">No products found</div>
          )}
          {results.map(p => (
            <button
              key={p.id}
              onClick={() => select(p)}
              className="w-full text-left px-4 py-2.5 hover:bg-indigo-50 transition-colors"
            >
              <div className="text-sm font-medium text-slate-800">{p.name}</div>
              <div className="text-xs text-slate-400">SKU: {p.sku} · ₹{p.price.toFixed(2)}</div>
            </button>
          ))}
        </div>
      )}
    </div>
  );
};

// ─── Payment Modal ──────────────────────────────────────────────────────────

const PaymentModal: React.FC<{
  open: boolean;
  invoiceId?: number;
  balanceAmount: number;
  invoiceNumber: string | null;
  mode?: 'api' | 'local';
  onLocalSubmit?: (data: { amount: number; method: PaymentMethod; reference?: string }) => void;
  onClose: () => void;
  onSuccess: () => void;
}> = ({ open, invoiceId, balanceAmount, invoiceNumber, mode = 'api', onLocalSubmit, onClose, onSuccess }) => {
  const [amount, setAmount] = useState('');
  const [method, setMethod] = useState<PaymentMethod>('CASH');
  const [reference, setReference] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const { showToast } = useToast();

  useEffect(() => {
    if (open) {
      setAmount(balanceAmount.toFixed(2));
      setMethod('CASH');
      setReference('');
      setError('');
    }
  }, [open, balanceAmount]);

  const handleSubmit = async () => {
    const amt = parseFloat(amount);
    if (isNaN(amt) || amt <= 0) { setError('Enter a valid amount'); return; }
    if (amt > balanceAmount + 0.01) { setError(`Amount exceeds balance (₹${balanceAmount.toFixed(2)})`); return; }
    
    if (mode === 'local') {
      onLocalSubmit?.({ amount: amt, method: method, reference: reference || undefined });
      onClose();
      return;
    }

    setLoading(true);
    try {
      if (!invoiceId) throw new Error("Invoice ID is missing");
      await api.post(`/invoices/${invoiceId}/payments`, { amount: amt, method, reference: reference || undefined });
      showToast('Payment recorded successfully');
      onSuccess();
      onClose();
    } catch (e: any) {
      setError(e.response?.data?.message ?? 'Failed to record payment');
    } finally {
      setLoading(false);
    }
  };

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm">
      <div className="bg-white rounded-2xl w-full max-w-sm shadow-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100 bg-gradient-to-r from-violet-600 to-indigo-600 text-white">
          <h3 className="font-semibold text-lg">💳 Record Payment</h3>
          <p className="text-violet-100 text-xs mt-0.5">Invoice {invoiceNumber ?? 'DRAFT'} — Balance: {fmt(balanceAmount)}</p>
        </div>
        <div className="p-5 space-y-4">
          <div className="space-y-1">
            <label className="block text-xs font-medium text-slate-600">Amount <span className="text-red-500">*</span></label>
            <input type="number" value={amount} onChange={e => setAmount(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-100" />
          </div>
          <div className="space-y-1">
            <label className="block text-xs font-medium text-slate-600">Payment Method <span className="text-red-500">*</span></label>
            <select value={method} onChange={e => setMethod(e.target.value as PaymentMethod)} className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-100 bg-white">
              {['CASH', 'CARD', 'UPI', 'BANK_TRANSFER', 'CHEQUE'].map(m => (
                <option key={m} value={m}>{m.replace('_', ' ')}</option>
              ))}
            </select>
          </div>
          <div className="space-y-1">
            <label className="block text-xs font-medium text-slate-600">Reference</label>
            <input type="text" value={reference} onChange={e => setReference(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-100" />
          </div>
          {error && <p className="text-xs text-red-500">{error}</p>}
          <div className="flex gap-3 pt-2">
            <button onClick={onClose} className="flex-1 px-4 py-2 rounded-lg text-sm border border-slate-200 text-slate-700 hover:bg-slate-50 transition-colors">Cancel</button>
            <button onClick={handleSubmit} disabled={loading} className="flex-1 px-4 py-2 rounded-lg text-sm font-medium bg-violet-600 text-white hover:bg-violet-500 disabled:opacity-50 transition-colors">
              {loading ? 'Saving...' : 'Record Payment'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

// ─── Main Create/Edit Invoice Page ───────────────────────────────────────────

export const CreateInvoicePage: React.FC = () => {
  const navigate = useNavigate();
  const { id } = useParams<{ id?: string }>();
  const isEdit = !!id;
  const { showToast } = useToast();

  const [form, setForm] = useState<InvoiceFormData>(EMPTY_FORM);
  const [buyer, setBuyer] = useState<Buyer | null>(null);
  const [saving, setSaving] = useState(false);
  const [initialLoading, setInitialLoading] = useState(isEdit);

  const [invoiceNumber, setInvoiceNumber] = useState<string | null>(null);
  const [invoiceStatus, setInvoiceStatus] = useState<string>('DRAFT');
  const [paidAmount, setPaidAmount] = useState(0);
  const [isPaymentModalOpen, setIsPaymentModalOpen] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleSignatureUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      showToast('Please upload an image file (PNG, JPG, GIF)');
      return;
    }

    if (file.size > 2 * 1024 * 1024) {
      showToast('Image size should be less than 2MB');
      return;
    }

    const reader = new FileReader();
    reader.onload = (event) => {
      if (event.target?.result && typeof event.target.result === 'string') {
        setForm(f => ({ ...f, signatureUrl: event.target!.result as string }));
      }
    };
    reader.readAsDataURL(file);
    
    // clear input so same file can be selected again if removed
    if (fileInputRef.current) {
        fileInputRef.current.value = '';
    }
  };

  // Load existing invoice for edit
  const loadInvoice = useCallback(() => {
    if (!isEdit) return;
    setInitialLoading(true);
    api.get(`/invoices/${id}`).then(res => {
      const inv = res.data;
      setInvoiceNumber(inv.invoiceNumber);
      setInvoiceStatus(inv.status);
      setPaidAmount(inv.paidAmount);
      setForm({
        buyerId: inv.buyerId,
        paymentType: inv.paymentType,
        invoiceDate: inv.invoiceDate ? inv.invoiceDate.split('T')[0] : today(),
        dueDate: inv.dueDate ? inv.dueDate.split('T')[0] : '',
        deliveryDate: inv.deliveryDate ? inv.deliveryDate.split('T')[0] : '',
        referenceNumber: inv.referenceNumber ?? '',
        notes: inv.notes ?? '',
        enableNotes: !!inv.notes,
        signatureUrl: inv.signatureUrl ?? '',
        items: (inv.items ?? []).map((it: any) => ({
          key: genKey(),
          productId: it.productId,
          name: it.name,
          qty: it.qty,
          unitPrice: it.unitPrice,
          discount: it.discount,
          taxPercent: it.taxPercent,
          total: it.total,
        })),
        extraCharges: (inv.extraCharges ?? []).map((ec: any) => ({
          key: genKey(),
          name: ec.name,
          amount: ec.amount,
        })),
      });
      if (inv.buyer) setBuyer(inv.buyer);
    }).finally(() => setInitialLoading(false));
  }, [id, isEdit]);

  useEffect(() => { loadInvoice(); }, [loadInvoice]);

  // Sync buyerId from buyer selection
  useEffect(() => {
    setForm(f => ({ ...f, buyerId: buyer?.id ?? null }));
  }, [buyer]);

  // Recompute item total when fields change
  const updateItem = (key: string, patch: Partial<Omit<LineItem, 'key'>>) => {
    setForm(f => ({
      ...f,
      items: f.items.map(it => {
        if (it.key !== key) return it;
        const updated = { ...it, ...patch };
        updated.total = computeItemTotal(updated);
        return updated;
      }),
    }));
  };

  const removeItem = (key: string) => setForm(f => ({ ...f, items: f.items.filter(it => it.key !== key) }));

  const addProduct = (p: Product) => {
    if (p.id === 0) {
      // Custom item
      setForm(f => ({
        ...f,
        items: [...f.items, { key: genKey(), name: 'Custom Item', qty: 1, unitPrice: 0, discount: 0, taxPercent: 0, total: 0 }],
      }));
    } else {
      if (form.items.some(it => it.productId === p.id)) { showToast('Product already added'); return; }
      const newItem: LineItem = { key: genKey(), productId: p.id, name: p.name, qty: 1, unitPrice: p.price, discount: 0, taxPercent: p.gstRate ?? 0, total: p.price + (p.price * (p.gstRate ?? 0) / 100) };
      setForm(f => ({ ...f, items: [...f.items, newItem] }));
    }
  };

  const addExtraCharge = () => setForm(f => ({ ...f, extraCharges: [...f.extraCharges, { key: genKey(), name: '', amount: 0 }] }));
  const removeExtraCharge = (key: string) => setForm(f => ({ ...f, extraCharges: f.extraCharges.filter(ec => ec.key !== key) }));
  const updateExtraCharge = (key: string, patch: Partial<Omit<ExtraCharge, 'key'>>) => {
    setForm(f => ({ ...f, extraCharges: f.extraCharges.map(ec => ec.key === key ? { ...ec, ...patch } : ec) }));
  };

  // Computed totals
  const subtotal = form.items.reduce((s, it) => {
    const base = it.qty * it.unitPrice;
    return s + (base - (base * it.discount) / 100);
  }, 0);
  const taxAmount = form.items.reduce((s, it) => {
    const base = it.qty * it.unitPrice;
    const afterDiscount = base - (base * it.discount) / 100;
    return s + (afterDiscount * it.taxPercent) / 100;
  }, 0);
  const extraTotal = form.extraCharges.reduce((s, ec) => s + (ec.amount || 0), 0);
  const totalAmount = subtotal + taxAmount + extraTotal;

  const buildPayload = (status?: 'DRAFT') => ({
    buyerId: form.buyerId || undefined,
    paymentType: form.paymentType,
    invoiceDate: form.invoiceDate || undefined,
    dueDate: form.dueDate || undefined,
    deliveryDate: form.deliveryDate || undefined,
    referenceNumber: form.referenceNumber || undefined,
    notes: form.enableNotes ? form.notes : undefined,
    signatureUrl: form.signatureUrl || undefined,
    items: form.items.filter(it => it.total > 0 || it.name).map(({ key, total, productId, ...rest }) => ({
      ...rest,
      qty: Number(rest.qty || 0),
      unitPrice: Number(rest.unitPrice || 0),
      discount: Number(rest.discount || 0),
      taxPercent: Number(rest.taxPercent || 0),
      productId: (productId && productId > 0) ? productId : undefined,
    })),
    extraCharges: form.extraCharges.map(({ key, ...rest }) => ({
      ...rest,
      amount: Number(rest.amount || 0)
    })),
  });

  const save = async (action: 'draft' | 'invoice' | 'print') => {
    setSaving(true);
    try {
      let activeInvoiceId = id ? Number(id) : undefined;

      if (isEdit) {
        await api.patch(`/invoices/${id}`, buildPayload());
      } else {
        // Step 1: Create draft invoice
        const res = await api.post('/invoices', buildPayload());
        activeInvoiceId = res.data.id;

        if (action === 'invoice' || action === 'print') {
          // Step 2: Finalize to generate Invoice Number and transition to UNPAID
          await api.post(`/invoices/${activeInvoiceId}/finalize`);

          // Step 3: Process Local Upfront Payment if provided (this will trigger status to PARTIAL or PAID)
          if (form.initialPayment && form.initialPayment.amount > 0) {
            await api.post(`/invoices/${activeInvoiceId}/payments`, form.initialPayment);
          }
        }
      }

      if (action === 'print' && activeInvoiceId) {
        try {
          const pdfRes = await api.get(`/invoices/${activeInvoiceId}/pdf`, { responseType: 'blob' });
          const blob = new Blob([pdfRes.data], { type: 'application/pdf' });
          const url = URL.createObjectURL(blob);
          window.open(url, '_blank');
        } catch { /* PDF open failed silently */ }
        showToast(isEdit ? 'Invoice updated' : 'Invoice saved');
      } else {
        showToast(action === 'draft' ? 'Draft saved' : isEdit ? 'Invoice updated' : 'Invoice saved successfully');
      }

      navigate('/invoices');
    } catch (e: any) {
      showToast(e.response?.data?.message ?? 'Failed to save invoice');
    } finally {
      setSaving(false);
    }
  };

  const handleMarkPaid = async () => {
    if (!id) return;
    try {
      await api.post(`/invoices/${id}/mark-paid`);
      showToast('Invoice marked as fully paid');
      loadInvoice();
    } catch (e: any) {
      showToast(e.response?.data?.message ?? 'Failed to mark as paid');
    }
  };

  const usedProductIds = new Set(form.items.map(it => it.productId).filter(Boolean) as number[]);

  // Calculate dynamic effective paid amount natively vs db
  const effectivePaidAmount = isEdit ? paidAmount : (form.initialPayment?.amount ?? 0);
  const balanceAmount = Math.max(0, totalAmount - effectivePaidAmount);

  const handleAddPaymentClick = () => {
    if (totalAmount <= 0) {
      showToast('Please add items with a total amount greater than 0 first.');
      return;
    }
    setIsPaymentModalOpen(true);
  };

  const handleMarkPaidClick = async () => {
    if (totalAmount <= 0) {
      showToast('Please add items with a total amount greater than 0 first.');
      return;
    }
    if (isEdit) {
      await handleMarkPaid();
    } else {
      setForm(f => ({
        ...f,
        initialPayment: { amount: totalAmount, method: 'CASH', reference: 'Marked as fully paid' }
      }));
      showToast('Marked as fully paid locally! Hit Save to finalize.');
    }
  };

  if (initialLoading) {
    return (
      <Layout>
        <div className="flex items-center justify-center h-64">
          <div className="text-slate-400 text-sm animate-pulse">Loading invoice…</div>
        </div>
      </Layout>
    );
  }

  return (
    <Layout hideSidebar={isFullscreen}>
      <div className={`${isFullscreen ? 'w-full max-w-full px-4' : 'max-w-6xl mx-auto'} pb-12 transition-all duration-300`}>

        {/* ── Top Header ── */}
        <div className="flex items-center justify-between mb-6 bg-white p-4 rounded-xl border border-slate-100 shadow-sm sticky top-0 z-10">
          <div className="flex items-center gap-4">
            <button onClick={() => navigate('/invoices')} className="text-sm font-medium text-slate-500 hover:text-slate-800 flex flex-col items-center">
              <span>&larr;</span><span className="text-[10px]">Back</span>
            </button>
            <div>
              <h1 className="text-xl font-bold text-slate-900 leading-tight">{isEdit ? 'Edit Invoice' : 'Create Invoice'}</h1>
              {buyer && <div className="text-xs font-semibold text-slate-500 uppercase">{buyer.name}</div>}
            </div>
            
            <div className="ml-8 flex items-center bg-slate-100 rounded-full p-1 text-xs font-medium">
              <span onClick={() => setIsFullscreen(false)} className={`px-3 py-1 rounded-full cursor-pointer transition-colors ${!isFullscreen ? 'bg-[#2950da] text-white shadow-sm' : 'text-slate-600 hover:text-slate-900 border-r border-slate-200'}`}>Default</span>
              <span onClick={() => setIsFullscreen(true)} className={`px-3 py-1 rounded-full cursor-pointer transition-colors ${isFullscreen ? 'bg-[#2950da] text-white shadow-sm ml-1' : 'ml-1 text-slate-600 hover:text-slate-900'}`}>Full Screen</span>
            </div>
            
            {(invoiceNumber || id) && (
              <div className="ml-4 flex items-center bg-white border border-slate-200 rounded-lg px-3 py-1.5 shadow-sm text-sm">
                <span className="text-slate-500 mr-2">Invoice No:</span>
                <span className="font-semibold text-slate-900">{invoiceNumber ?? `INV-DRAFT-${id}`}</span>
              </div>
            )}
          </div>

          <div className="flex items-center gap-2">
            <button onClick={() => save('draft')} disabled={saving} className="px-4 py-2 bg-slate-50 text-slate-700 hover:bg-slate-100 border border-slate-200 rounded-lg text-sm font-medium transition disabled:opacity-50">
              Save as Draft
            </button>
            <button onClick={() => save('print')} disabled={saving} className="px-4 py-2 bg-slate-50 text-slate-700 hover:bg-slate-100 border border-slate-200 rounded-lg text-sm font-medium transition disabled:opacity-50">
              Save &amp; Print
            </button>
            <button onClick={() => save('invoice')} disabled={saving} className="px-5 py-2 bg-[#2950da] text-white hover:bg-[#2041b6] rounded-lg text-sm font-medium transition shadow-sm disabled:opacity-50 flex items-center gap-2">
              Save &rarr;
            </button>
          </div>
        </div>

        <div className="space-y-5">
          {/* Customer */}
          <div className="bg-white rounded-xl border border-slate-100 shadow-sm p-5">
            <SectionHeading title="Customer" subtitle="Select existing buyer" />
            <div className="max-w-xl">
              <BuyerSearch value={buyer} onChange={setBuyer} />
            </div>

            {buyer && (
              <div className="mt-5 p-4 rounded-xl border border-slate-200 bg-slate-50 max-w-xl">
                <h4 className="text-xs font-semibold text-slate-800 uppercase tracking-wider mb-4 flex items-center gap-2">
                  <span>Billing Address</span>
                </h4>
                <div className="flex flex-col sm:flex-row gap-6 text-sm text-slate-600">
                  <div className="flex-1">
                    <div className="font-semibold text-slate-900 mb-1">{buyer.name}</div>
                    {(buyer.addressLine1 || buyer.addressLine2) && (
                      <div className="text-slate-600 leading-snug">
                        {buyer.addressLine1}
                        {buyer.addressLine2 ? <>, {buyer.addressLine2}</> : null}
                      </div>
                    )}
                    {(buyer.city || buyer.state || buyer.pincode) && (
                      <div className="text-slate-600 leading-snug mt-0.5">
                        {[buyer.city, buyer.state, buyer.pincode].filter(Boolean).join(', ')}
                      </div>
                    )}
                    {buyer.country && <div className="text-slate-600 mt-0.5">{buyer.country}</div>}
                    {!buyer.addressLine1 && !buyer.city && !buyer.location && (
                       <div className="italic text-slate-400 mt-1 text-xs">No physical address stored on file.</div>
                    )}
                    {buyer.location && !buyer.addressLine1 && (
                       <div className="text-slate-600 mt-1 leading-snug">{buyer.location}</div>
                    )}
                  </div>
                  <div className="flex-1 space-y-1.5 text-slate-600 sm:border-l sm:border-slate-200 sm:pl-6 text-xs">
                    {buyer.gstin && <div><span className="font-medium text-slate-900 inline-block w-12">GSTIN:</span> {buyer.gstin}</div>}
                    {buyer.email && <div><span className="font-medium text-slate-900 inline-block w-12">Email:</span> {buyer.email}</div>}
                    {buyer.contact && <div><span className="font-medium text-slate-900 inline-block w-12">Phone:</span> {buyer.contact}</div>}
                    {!buyer.gstin && !buyer.email && !buyer.contact && (
                      <div className="italic text-slate-400">No contact details stored.</div>
                    )}
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Invoice Details */}
          <div className="bg-white rounded-xl border border-slate-100 shadow-sm p-5">
            <SectionHeading title="Invoice Details" />
            <div className="grid grid-cols-4 gap-4">
              <FormField label="Invoice Date">
                <input type="date" value={form.invoiceDate} onChange={e => setForm(f => ({ ...f, invoiceDate: e.target.value }))} className={inputCls} />
              </FormField>
              <FormField label="Due Date">
                <input type="date" value={form.dueDate} onChange={e => setForm(f => ({ ...f, dueDate: e.target.value }))} className={inputCls} />
              </FormField>
              <FormField label="Delivery Date">
                <input type="date" value={form.deliveryDate} onChange={e => setForm(f => ({ ...f, deliveryDate: e.target.value }))} className={inputCls} />
              </FormField>
              <FormField label="Payment Type">
                <select value={form.paymentType} onChange={e => setForm(f => ({ ...f, paymentType: e.target.value as PaymentType }))} className={selectCls}>
                  {PAYMENT_TYPES.map(pt => <option key={pt.value} value={pt.value}>{pt.label}</option>)}
                </select>
              </FormField>
              <FormField label="Reference Number" className="col-span-1">
                <input type="text" value={form.referenceNumber} onChange={e => setForm(f => ({ ...f, referenceNumber: e.target.value }))} className={inputCls} placeholder="PO / Ref #" />
              </FormField>
            </div>
          </div>

          {/* Line Items */}
          <div className="bg-white rounded-xl border border-slate-100 shadow-sm p-5">
            <SectionHeading title="Products / Items" subtitle="Search to add products or create custom ones" />
            <div className="w-96 mb-4">
              <ProductSearch onSelect={addProduct} usedIds={usedProductIds} />
            </div>

            {form.items.length > 0 ? (
              <div className="overflow-x-auto border border-slate-100 rounded-xl">
                <table className="w-full text-xs">
                  <thead className="bg-slate-50 border-b border-slate-100">
                    <tr className="text-left text-slate-500">
                      <th className="py-3 px-4 font-semibold uppercase tracking-wide">Product</th>
                      <th className="py-3 px-2 font-semibold uppercase tracking-wide w-24 text-right">Qty</th>
                      <th className="py-3 px-2 font-semibold uppercase tracking-wide w-32 text-right">Unit Price</th>
                      <th className="py-3 px-2 font-semibold uppercase tracking-wide w-24 text-right">Disc%</th>
                      <th className="py-3 px-2 font-semibold uppercase tracking-wide w-24 text-right">Tax%</th>
                      <th className="py-3 px-4 font-semibold uppercase tracking-wide w-32 text-right">Total</th>
                      <th className="py-3 px-2 w-10"></th>
                    </tr>
                  </thead>
                  <tbody>
                    {form.items.map(item => (
                      <tr key={item.key} className="border-b border-slate-50 last:border-0 hover:bg-slate-50/50 transition-colors">
                        <td className="py-2 px-4">
                          <input
                            value={item.name}
                            onChange={e => updateItem(item.key, { name: e.target.value })}
                            className="w-full px-2 py-1.5 rounded border border-transparent hover:border-slate-200 focus:bg-white focus:border-indigo-300 focus:ring-2 focus:ring-indigo-100 outline-none text-xs bg-transparent"
                          />
                        </td>
                        <td className="py-2 px-2">
                          <input
                            type="number" value={item.qty} min="1" step="1"
                            onChange={e => updateItem(item.key, { qty: Math.floor(Number(e.target.value)) || 0 })}
                            className="w-full px-2 py-1.5 text-right rounded border border-transparent hover:border-slate-200 focus:bg-white focus:border-indigo-300 focus:ring-2 focus:ring-indigo-100 outline-none text-xs bg-transparent"
                          />
                        </td>
                        <td className="py-2 px-2">
                          <input
                            type="number" value={item.unitPrice} min="0" step="0.01"
                            onChange={e => updateItem(item.key, { unitPrice: parseFloat(e.target.value) || 0 })}
                            className="w-full px-2 py-1.5 text-right rounded border border-transparent hover:border-slate-200 focus:bg-white focus:border-indigo-300 focus:ring-2 focus:ring-indigo-100 outline-none text-xs bg-transparent"
                          />
                        </td>
                        <td className="py-2 px-2">
                          <input
                            type="number" value={item.discount} min="0" max="100" step="0.1"
                            onChange={e => updateItem(item.key, { discount: parseFloat(e.target.value) || 0 })}
                            className="w-full px-2 py-1.5 text-right rounded border border-transparent hover:border-slate-200 focus:bg-white focus:border-indigo-300 focus:ring-2 focus:ring-indigo-100 outline-none text-xs bg-transparent"
                          />
                        </td>
                        <td className="py-2 px-2">
                          <select
                            value={item.taxPercent}
                            onChange={e => updateItem(item.key, { taxPercent: parseFloat(e.target.value) || 0 })}
                            className="w-full px-2 py-1.5 text-right rounded border border-transparent hover:border-slate-200 focus:bg-white focus:border-indigo-300 focus:ring-2 focus:ring-indigo-100 outline-none text-xs bg-transparent appearance-none"
                          >
                            {[0, 5, 12, 18, 28, 40].map(rate => (
                              <option key={rate} value={rate}>{rate}%</option>
                            ))}
                          </select>
                        </td>
                        <td className="py-2 px-4 text-right font-medium text-slate-800 bg-slate-50/50">
                          {fmt(item.total)}
                        </td>
                        <td className="py-2 px-2 text-center">
                          <button onClick={() => removeItem(item.key)} className="text-slate-300 hover:text-red-500 transition-colors p-1">
                            <Trash2 size={14} />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="p-8 rounded-xl border-2 border-dashed border-slate-200 text-center text-slate-400 text-xs mt-2">
                No items added. Search above to add products.
              </div>
            )}
          </div>

          {/* Full-width Toggle Bars for Extra Charges & Notes */}
          <div className="bg-[#fffdf0] rounded-xl border border-amber-100 shadow-sm p-4 flex items-center gap-4 cursor-pointer hover:bg-amber-50/50 transition" onClick={addExtraCharge}>
            <div className="w-8 h-8 rounded-lg bg-amber-100 flex items-center justify-center text-amber-600">
              <Plus size={16} />
            </div>
            <div className="flex-1">
              <h3 className="text-sm font-semibold text-amber-900">Extra Charges</h3>
              <p className="text-xs text-amber-700 font-medium opacity-80 mt-0.5">Add delivery, packing, or other charges</p>
            </div>
            <div className="w-10 h-5 bg-amber-200/50 rounded-full flex items-center px-1">
              <div className={`w-3.5 h-3.5 rounded-full bg-white shadow-sm transition-transform ${form.extraCharges.length > 0 ? 'translate-x-4' : ''}`}></div>
            </div>
          </div>

          {form.extraCharges.length > 0 && (
            <div className="bg-white rounded-xl border border-slate-100 shadow-sm p-5 pl-16 grid gap-2">
              {form.extraCharges.map(ec => (
                <div key={ec.key} className="flex gap-3 max-w-lg">
                  <input value={ec.name} onChange={e => updateExtraCharge(ec.key, { name: e.target.value })} placeholder="Charge name" className={`${inputCls} flex-1`} />
                  <input type="number" value={ec.amount} min="0" step="0.01" onChange={e => updateExtraCharge(ec.key, { amount: parseFloat(e.target.value) || 0 })} placeholder="Amount" className={`${inputCls} w-32 text-right bg-slate-50`} />
                  <button onClick={() => removeExtraCharge(ec.key)} className="text-red-400 p-2 hover:bg-red-50 rounded"><Trash2 size={14}/></button>
                </div>
              ))}
            </div>
          )}

          <div className="bg-[#f4f7ff] rounded-xl border border-blue-100 shadow-sm p-4 flex items-center gap-4 cursor-pointer hover:bg-blue-50/80 transition" onClick={() => setForm(f => ({...f, enableNotes: !f.enableNotes}))}>
            <div className="w-8 h-8 rounded-lg bg-blue-100 flex items-center justify-center text-blue-600">
              <MessageSquare size={14} fill="currentColor" />
            </div>
            <div className="flex-1">
              <h3 className="text-sm font-semibold text-blue-900">Notes / Comments</h3>
              <p className="text-xs text-blue-700 font-medium opacity-80 mt-0.5">Add notes to display on the invoice</p>
            </div>
            <div className={`w-10 h-5 rounded-full flex items-center px-1 transition-colors ${form.enableNotes ? 'bg-blue-500' : 'bg-slate-200'}`}>
              <div className={`w-3.5 h-3.5 rounded-full bg-white shadow-sm transition-transform ${form.enableNotes ? 'translate-x-4' : ''}`}></div>
            </div>
          </div>
          
          {form.enableNotes && (
            <div className="bg-white rounded-xl border border-slate-100 p-5 shadow-sm">
               <textarea value={form.notes} onChange={e => setForm(f => ({...f, notes: e.target.value}))} rows={3} placeholder="Type notes here..." className={`${inputCls} w-full resize-none`} />
            </div>
          )}

          {/* ── HUGE BOTTOM UNIFIED BLOCK ── */}
          <div className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden">
            <div className="grid grid-cols-2 lg:grid-cols-5 min-h-[400px]">
              
              {/* Left Side (Signature & Payments) */}
              <div className="col-span-1 lg:col-span-3 flex flex-col gap-6 p-8 border-r border-slate-100 bg-[#fafcff]">
                
                {/* Signature Panel */}
                <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm w-80">
                  <h3 className="font-semibold text-slate-800 text-sm mb-4">Signature</h3>
                  
                  {form.signatureUrl ? (
                    <div className="space-y-3">
                      <img src={form.signatureUrl} alt="Signature" className="h-16 w-full object-contain border border-dashed border-slate-300 rounded p-1" />
                      <button onClick={() => setForm(f => ({...f, signatureUrl: ''}))} className="w-full text-xs text-red-500 hover:text-red-700 font-medium">Remove Signature</button>
                    </div>
                  ) : (
                    <div>
                      <input 
                        type="file" 
                        ref={fileInputRef} 
                        onChange={handleSignatureUpload} 
                        accept="image/png, image/jpeg, image/gif" 
                        className="hidden" 
                      />
                      <button 
                        onClick={() => fileInputRef.current?.click()} 
                        className="w-full bg-[#2950da] hover:bg-[#2041b6] text-white py-2.5 rounded-lg text-sm font-medium transition shadow-sm flex justify-center items-center gap-2"
                      >
                         <span className="w-4 h-4 rounded border-2 border-white flex items-center justify-center text-[10px] font-bold">P</span>
                         Upload Signature Image
                      </button>
                      <p className="text-[10px] text-slate-400 mt-2 text-center text-medium">Upload a PNG, JPG, or GIF image (max 2MB)</p>
                    </div>
                  )}
                </div>

                {/* Payments Panel (matching screenshot) */}
                <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm w-full max-w-md">
                  <h3 className="font-semibold text-slate-800 text-sm mb-4">Payments</h3>
                  
                  <div className="space-y-3 mb-6">
                    <div className="flex justify-between items-center text-sm">
                       <span className="text-slate-500 font-medium">Total Amount</span>
                       <span className="font-bold text-slate-900">{fmt(totalAmount)}</span>
                    </div>
                    <div className="flex justify-between items-center text-sm">
                       <span className="text-emerald-600 font-medium">Paid</span>
                       <span className="font-bold text-emerald-600">{fmt(effectivePaidAmount)}</span>
                    </div>
                    <div className="flex justify-between items-center text-sm pt-2 border-t border-slate-100">
                       <span className="text-slate-800 font-bold">Balance</span>
                       <span className="font-bold text-red-600">{fmt(balanceAmount)}</span>
                    </div>
                  </div>
                  
                  {invoiceStatus === 'PAID' ? (
                     <div className="w-full bg-emerald-50 border border-emerald-100 text-emerald-600 py-2.5 rounded-lg text-sm font-semibold flex items-center justify-center gap-2">
                        <CheckCircle size={16} /> Fully Paid
                     </div>
                  ) : (
                     <div className="space-y-3">
                       <button onClick={handleAddPaymentClick} className="w-full bg-slate-50 border border-slate-200 hover:bg-slate-100 text-slate-700 py-2.5 rounded-lg text-sm font-semibold transition">
                          + Add Payment
                       </button>
                       <button onClick={handleMarkPaidClick} className="w-full bg-[#2950da] hover:bg-[#2041b6] text-white py-2.5 rounded-lg text-sm font-semibold transition shadow-sm">
                          Mark as Fully Paid
                       </button>
                     </div>
                  )}
                </div>

              </div>

              {/* Right Side (Summary) */}
              <div className="col-span-1 lg:col-span-2 p-8 flex flex-col justify-between">
                <div>
                  <h3 className="font-semibold text-slate-800 mb-6 text-sm ml-auto text-right">Invoice Summary</h3>
                  
                  <div className="space-y-3 text-sm">
                    <div className="flex justify-between">
                       <span className="text-slate-500 font-medium">Subtotal</span>
                       <span className="font-bold text-slate-800">{fmt(subtotal)}</span>
                    </div>
                    <div className="flex justify-between">
                       <span className="text-slate-500 font-medium">Tax</span>
                       <span className="font-medium text-slate-600">{fmt(taxAmount)}</span>
                    </div>
                    {extraTotal > 0 && (
                      <div className="flex justify-between">
                         <span className="text-slate-500 font-medium">Extra Charges</span>
                         <span className="font-medium text-slate-600">{fmt(extraTotal)}</span>
                      </div>
                    )}
                    
                    <div className="border-t border-slate-200 my-4 py-4 mt-8 flex justify-between items-center bg-slate-50 -mx-8 px-8">
                       <span className="font-bold text-slate-800 text-sm">Total</span>
                       <span className="font-bold text-emerald-600 text-lg">{fmt(totalAmount)}</span>
                    </div>
                    
                    <div className="flex justify-between py-1">
                       <span className="text-slate-500 font-medium">Received</span>
                       <span className="font-medium text-slate-600">{fmt(effectivePaidAmount)}</span>
                    </div>
                    <div className="flex justify-between py-1">
                       <span className="text-slate-500 font-medium">Balance</span>
                       <span className="font-medium text-amber-600">{fmt(balanceAmount)}</span>
                    </div>
                  </div>
                </div>

                {/* Bottom Action Footer */}
                <div className="mt-auto pt-8 flex items-center justify-end gap-3 flex-wrap">
                  <button onClick={() => navigate('/invoices')} className="px-5 py-2.5 bg-white border border-slate-200 hover:border-slate-300 text-slate-700 rounded-lg text-sm font-semibold transition">Cancel</button>
                  <button onClick={() => save('draft')} disabled={saving} className="px-5 py-2.5 bg-white border border-slate-200 hover:border-slate-300 text-slate-700 rounded-lg text-sm font-semibold transition shadow-sm disabled:opacity-50">Save Draft</button>
                  <button onClick={() => save('print')} disabled={saving} className="px-5 py-2.5 bg-[#2950da] hover:bg-[#2041b6] text-white rounded-lg text-sm font-semibold transition shadow-sm disabled:opacity-50">Save &amp; Print</button>
                  <button onClick={() => save('invoice')} disabled={saving} className="px-6 py-2.5 bg-[#10b981] hover:bg-[#059669] text-white rounded-lg text-sm font-semibold flex items-center gap-2 transition shadow-sm disabled:opacity-50">Save Invoice &rarr;</button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <PaymentModal
        open={isPaymentModalOpen}
        invoiceId={id ? Number(id) : undefined}
        balanceAmount={isEdit ? balanceAmount : totalAmount}
        invoiceNumber={invoiceNumber}
        mode={isEdit ? 'api' : 'local'}
        onLocalSubmit={(data) => {
          setForm(f => ({ ...f, initialPayment: data }));
          showToast('Payment recorded locally. Hit Save to finalize.');
        }}
        onClose={() => setIsPaymentModalOpen(false)}
        onSuccess={loadInvoice}
      />
    </Layout>
  );
};
