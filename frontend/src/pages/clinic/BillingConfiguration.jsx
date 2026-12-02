// import { useEffect, useState } from 'react';
// import { Link } from 'react-router-dom';
// import { Receipt, Save, Plus, CreditCard } from 'lucide-react';
// import { useCallback } from 'react';
// import api from '../../services/api';
// import Button from '../../components/common/Button';
// import ErrorMessage from '../../components/common/ErrorMessage';
// import LoadingSpinner from '../../components/common/LoadingSpinner';
// import SuccessMessage from '../../components/common/SuccessMessage';
// import { usePermissions } from '../../hooks/usePermissions';
// import { clinicService } from '../../services/clinicService';
// import { errorMessage, fieldErrors } from '../../services/api';

// const defaults = { invoicePrefix: 'INV', nextInvoiceNumber: 1, taxPercent: 0, discountPercent: 0, paymentMethods: [], invoiceFooter: '', paymentTermsDays: '', includeClinicDetails: true };
// const manualMethods = [['cash', 'Cash at clinic (COD)'], ['bank_transfer', 'Bank transfer'], ['card', 'Card (external terminal)'], ['upi', 'UPI'], ['other', 'Other']];
// const configuredMethods = [...manualMethods, ['razorpay', 'Razorpay online']];

// function loadRazorpayCheckout() {
//   if (window.Razorpay) return Promise.resolve(true);
//   return new Promise((resolve) => {
//     const script = document.createElement('script');
//     script.src = 'https://checkout.razorpay.com/v1/checkout.js';
//     script.async = true;
//     script.onload = () => resolve(Boolean(window.Razorpay));
//     script.onerror = () => resolve(false);
//     document.body.appendChild(script);
//   });
// }

// export default function BillingConfiguration() {
//   const { can } = usePermissions();
//   const editable = can('billing.update');
//   const [branches, setBranches] = useState([]);
//   const [branchId, setBranchId] = useState('');
//   const [source, setSource] = useState('default');
//   const [currency, setCurrency] = useState(null);
//   const [form, setForm] = useState(defaults);
//   const [loading, setLoading] = useState(true);
//   const [saving, setSaving] = useState(false);
//   const [error, setError] = useState('');
//   const [errors, setErrors] = useState({});
//   const [notice, setNotice] = useState('');
//   const [invoices, setInvoices] = useState([]);
//   const [patients, setPatients] = useState([]);
//   const [invoiceForm, setInvoiceForm] = useState({ patientId: '', description: '', quantity: 1, unitPrice: '' });
//   const [paymentForm, setPaymentForm] = useState({});
//   const [invoiceError, setInvoiceError] = useState('');
//   const [invoiceBusy, setInvoiceBusy] = useState(false);
//   const loadInvoices = useCallback(async () => {
//     try {
//       const [invoiceResponse, patientResponse] = await Promise.all([
//         clinicService.invoices({ limit: 100 }), api.get('/clinic/operations/patients', { params: { limit: 100 } }),
//       ]);
//       setInvoices(invoiceResponse.data.items || []); setPatients(patientResponse.data.data?.items || patientResponse.data.items || []); setInvoiceError('');
//     } catch (e) { setInvoiceError(errorMessage(e)); }
//   }, []);

//   useEffect(() => { clinicService.branches().then((res) => setBranches(res.data.branches.filter((branch) => branch.status === 'active'))).catch(() => {}); }, []);
//   useEffect(() => { if (can('billing.view')) loadInvoices(); }, [can, loadInvoices]);
//   useEffect(() => {
//     setLoading(true);
//     clinicService.billingSettings(branchId ? { branchId } : {}).then((res) => {
//       setForm({ ...defaults, ...res.data.settings, paymentTermsDays: res.data.settings.paymentTermsDays ?? '' });
//       setSource(res.data.source); setCurrency(res.data.currency); setError('');
//     }).catch((e) => setError(errorMessage(e))).finally(() => setLoading(false));
//   }, [branchId]);
//   const set = (key) => (event) => setForm((old) => ({ ...old, [key]: event.target.value }));
//   const submit = async (event) => {
//     event.preventDefault(); setSaving(true); setError(''); setNotice(''); setErrors({});
//     const body = { ...form, nextInvoiceNumber: Number(form.nextInvoiceNumber), taxPercent: Number(form.taxPercent), discountPercent: Number(form.discountPercent), paymentTermsDays: form.paymentTermsDays === '' ? null : Number(form.paymentTermsDays) };
//     try { const res = await clinicService.updateBillingSettings(body, branchId ? { branchId } : {}); setForm({ ...defaults, ...res.data.settings, paymentTermsDays: res.data.settings.paymentTermsDays ?? '' }); setSource(res.data.source); setCurrency(res.data.currency); setNotice('Billing configuration saved.'); }
//     catch (e) { setErrors(fieldErrors(e)); setError(errorMessage(e)); }
//     finally { setSaving(false); }
//   };
//   const createInvoice = async (event) => {
//     event.preventDefault(); setInvoiceBusy(true); setInvoiceError('');
//     try {
//       await clinicService.createInvoice({ patientId: Number(invoiceForm.patientId), ...(branchId ? { branchId: Number(branchId) } : {}), items: [{ description: invoiceForm.description, quantity: Number(invoiceForm.quantity), unitPrice: Number(invoiceForm.unitPrice) }] });
//       setInvoiceForm({ patientId: '', description: '', quantity: 1, unitPrice: '' }); await loadInvoices();
//     } catch (e) { setInvoiceError(errorMessage(e)); } finally { setInvoiceBusy(false); }
//   };
//   const recordPayment = async (invoice) => {
//     const form = paymentForm[invoice.id] || {};
//     if (!form.amount) return setInvoiceError('Enter the payment amount to record.');
//     setInvoiceBusy(true); setInvoiceError('');
//     try { await clinicService.recordInvoicePayment(invoice.id, { amount: Number(form.amount), method: form.method || 'cash', reference: form.reference || undefined }); setPaymentForm((state) => ({ ...state, [invoice.id]: { ...form, amount: '' } })); await loadInvoices(); }
//     catch (e) { setInvoiceError(errorMessage(e)); } finally { setInvoiceBusy(false); }
//   };
//   const payWithRazorpay = async (invoice) => {
//     setInvoiceBusy(true); setInvoiceError('');
//     try {
//       const response = await clinicService.createRazorpayOrder(invoice.id);
//       const order = response.data.order;
//       if (!await loadRazorpayCheckout()) { setInvoiceError('Razorpay Checkout could not be loaded. Check your connection and try again.'); setInvoiceBusy(false); return; }
//       const checkout = new window.Razorpay({
//         key: order.keyId, amount: order.amount, currency: order.currency,
//         name: 'ClinicSuite', description: `Invoice ${invoice.invoiceNumber}`, order_id: order.orderId,
//         prefill: order.patient || {},
//         handler: async (result) => {
//           setInvoiceBusy(true);
//           try { await clinicService.verifyRazorpayPayment(invoice.id, { orderId: result.razorpay_order_id, paymentId: result.razorpay_payment_id, signature: result.razorpay_signature }); await loadInvoices(); setInvoiceError(''); }
//           catch (e) { setInvoiceError(errorMessage(e)); }
//           finally { setInvoiceBusy(false); }
//         },
//         modal: { ondismiss: () => setInvoiceBusy(false) },
//         theme: { color: '#2563eb' },
//       });
//       checkout.on('payment.failed', (event) => { setInvoiceError(event.error?.description || 'Razorpay payment failed.'); setInvoiceBusy(false); });
//       checkout.open();
//     } catch (e) { setInvoiceError(errorMessage(e)); setInvoiceBusy(false); }
//   };
//   if (loading) return <LoadingSpinner />;
//   return <div className="mx-auto max-w-4xl space-y-6">
//     <header><div className="flex items-center gap-2"><Receipt className="h-6 w-6 text-primary-700" /><h1 className="text-2xl font-semibold text-slate-900">Billing configuration</h1></div><p className="mt-1 text-sm text-slate-500">Configure invoice defaults. These settings do not process payments or create invoices.</p></header>
//     <ErrorMessage>{error}</ErrorMessage><SuccessMessage>{notice}</SuccessMessage>
//     {branches.length > 0 && <label className="block max-w-sm text-sm font-medium text-slate-700">Configuration scope<select className="field mt-1" value={branchId} onChange={(e) => setBranchId(e.target.value)}><option value="">Clinic default</option>{branches.map((branch) => <option value={branch.id} key={branch.id}>{branch.name}</option>)}</select></label>}
//     {branchId && source === 'clinic_default' && <p className="rounded-xl bg-blue-50 p-3 text-sm text-blue-800">This branch currently inherits the clinic default. Saving creates a branch-specific override.</p>}
//     {source === 'default' && <p className="rounded-xl bg-slate-50 p-3 text-sm text-slate-600">No saved configuration yet. Defaults shown below are only configuration defaults.</p>}
//     <form onSubmit={submit} className="space-y-5">
//       <section className="card grid gap-4 p-5 sm:grid-cols-2"><h2 className="font-semibold text-slate-900 sm:col-span-2">Invoice numbering and tax</h2>
//         <label className="text-sm text-slate-700">Invoice prefix<input className="field mt-1 uppercase" value={form.invoicePrefix} onChange={(e) => setForm((old) => ({ ...old, invoicePrefix: e.target.value.toUpperCase() }))} maxLength={20} disabled={!editable}/>{errors.invoicePrefix && <span className="mt-1 block text-xs text-red-600">{errors.invoicePrefix}</span>}</label>
//         <label className="text-sm text-slate-700">Next invoice number<input className="field mt-1" type="number" min="1" value={form.nextInvoiceNumber} onChange={set('nextInvoiceNumber')} disabled={!editable}/>{errors.nextInvoiceNumber && <span className="mt-1 block text-xs text-red-600">{errors.nextInvoiceNumber}</span>}</label>
//         <label className="text-sm text-slate-700">Tax rate (%)<input className="field mt-1" type="number" min="0" max="100" step="0.01" value={form.taxPercent} onChange={set('taxPercent')} disabled={!editable}/>{errors.taxPercent && <span className="mt-1 block text-xs text-red-600">{errors.taxPercent}</span>}</label>
//         <label className="text-sm text-slate-700">Maximum configured discount (%)<input className="field mt-1" type="number" min="0" max="100" step="0.01" value={form.discountPercent} onChange={set('discountPercent')} disabled={!editable}/>{errors.discountPercent && <span className="mt-1 block text-xs text-red-600">{errors.discountPercent}</span>}</label>
//         <label className="text-sm text-slate-700">Payment terms (days)<input className="field mt-1" type="number" min="0" max="365" value={form.paymentTermsDays} onChange={set('paymentTermsDays')} disabled={!editable}/></label>
//         <p className="self-end pb-3 text-sm text-slate-600">Currency: {currency || 'Not configured'} <Link className="ml-1 text-primary-700 hover:underline" to="/clinic/settings">Change clinic currency</Link></p>
//         <label className="flex items-center gap-2 self-end pb-3 text-sm text-slate-700"><input type="checkbox" checked={Boolean(form.includeClinicDetails)} onChange={(e) => setForm((old) => ({ ...old, includeClinicDetails: e.target.checked }))} disabled={!editable}/>Include clinic details on invoices</label>
//       </section>
//       <section className="card space-y-4 p-5"><h2 className="font-semibold text-slate-900">Accepted payment methods</h2><div className="flex flex-wrap gap-4">{configuredMethods.map(([value, label]) => <label className="flex items-center gap-2 text-sm text-slate-700" key={value}><input type="checkbox" checked={form.paymentMethods.includes(value)} onChange={(e) => setForm((old) => ({ ...old, paymentMethods: e.target.checked ? [...old.paymentMethods, value] : old.paymentMethods.filter((method) => method !== value) }))} disabled={!editable}/>{label}</label>)}</div>{form.paymentMethods.includes('razorpay') && <p className="text-xs text-slate-500">Razorpay checkout requires RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET in the backend environment.</p>}</section>
//       <section className="card space-y-3 p-5"><h2 className="font-semibold text-slate-900">Invoice footer</h2><textarea className="field min-h-24" value={form.invoiceFooter || ''} onChange={set('invoiceFooter')} maxLength={2000} disabled={!editable}/><p className="text-xs text-slate-500">No card details are stored by ClinicSuite. Razorpay securely handles checkout.</p></section>
//       {editable && <div className="flex justify-end"><Button type="submit" loading={saving} icon={Save}>Save billing configuration</Button></div>}
//     </form>
//     {can('billing.view') && <section className="space-y-4 border-t border-slate-200 pt-6">
//       <header><h2 className="text-xl font-semibold text-slate-900">Clinic invoices</h2><p className="mt-1 text-sm text-slate-500">Create invoices for clinic patients and record payments received through your configured methods.</p></header>
//       <ErrorMessage>{invoiceError}</ErrorMessage>
//       {editable && <form onSubmit={createInvoice} className="card grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-5">
//         <select className="field" required value={invoiceForm.patientId} onChange={(e) => setInvoiceForm({ ...invoiceForm, patientId: e.target.value })}><option value="">Select patient</option>{patients.map((p) => <option key={p.id} value={p.id}>{p.firstName} {p.lastName} · {p.patientNumber}</option>)}</select>
//         <input className="field" required maxLength={180} placeholder="Service or item" value={invoiceForm.description} onChange={(e) => setInvoiceForm({ ...invoiceForm, description: e.target.value })}/>
//         <input className="field" required type="number" min="1" max="10000" placeholder="Quantity" value={invoiceForm.quantity} onChange={(e) => setInvoiceForm({ ...invoiceForm, quantity: e.target.value })}/>
//         <input className="field" required type="number" min="0" step="0.01" placeholder="Unit price" value={invoiceForm.unitPrice} onChange={(e) => setInvoiceForm({ ...invoiceForm, unitPrice: e.target.value })}/>
//         <Button type="submit" loading={invoiceBusy} icon={Plus}>Create invoice</Button>
//       </form>}
//       <div className="card overflow-x-auto"><table className="min-w-full divide-y divide-slate-100"><thead className="bg-slate-50"><tr>{['Invoice','Patient','Date','Total','Paid','Balance','Status','Payment'].map((label) => <th className="th" key={label}>{label}</th>)}</tr></thead><tbody className="divide-y divide-slate-100">{invoices.map((invoice) => <tr key={invoice.id}><td className="td font-medium">{invoice.invoiceNumber}</td><td className="td">{invoice.patient?.firstName} {invoice.patient?.lastName}</td><td className="td">{new Date(invoice.createdAt).toLocaleDateString()}</td><td className="td">{currency || ''} {invoice.total.toFixed(2)}</td><td className="td">{currency || ''} {invoice.paidAmount.toFixed(2)}</td><td className="td">{currency || ''} {invoice.balance.toFixed(2)}</td><td className="td capitalize">{invoice.status}</td><td className="td">{editable && invoice.balance > 0 && <div className="flex min-w-64 flex-wrap items-center gap-2"><input aria-label="Payment amount" className="field w-24" type="number" min="0.01" max={invoice.balance} step="0.01" placeholder="Amount" value={paymentForm[invoice.id]?.amount || ''} onChange={(e) => setPaymentForm({ ...paymentForm, [invoice.id]: { ...paymentForm[invoice.id], amount: e.target.value } })}/><select aria-label="Payment method" className="field w-36" value={paymentForm[invoice.id]?.method || 'cash'} onChange={(e) => setPaymentForm({ ...paymentForm, [invoice.id]: { ...paymentForm[invoice.id], method: e.target.value } })}>{manualMethods.map(([value,label]) => <option key={value} value={value}>{label}</option>)}</select><Button size="sm" disabled={invoiceBusy} onClick={() => recordPayment(invoice)} icon={CreditCard}>Record</Button>{form.paymentMethods.includes('razorpay') && <Button size="sm" variant="secondary" disabled={invoiceBusy || currency !== 'INR'} onClick={() => payWithRazorpay(invoice)} icon={CreditCard}>Pay online</Button>}</div>}</td></tr>)}{!invoices.length && <tr><td className="td py-8 text-center text-slate-500" colSpan="8">No clinic invoices yet.</td></tr>}</tbody></table></div>
//       <p className="text-xs text-slate-500">Recording a payment logs a payment reported as received by clinic staff. This does not charge a card or verify a bank transfer with a payment gateway.</p>
//     </section>}
//   </div>;
// }



import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Receipt,
  Save,
  Plus,
  CreditCard,
  X,
  Settings,
  FilePlus2,
  RefreshCw,
} from 'lucide-react';

import api from '../../services/api';
import Button from '../../components/common/Button';
import ErrorMessage from '../../components/common/ErrorMessage';
import LoadingSpinner from '../../components/common/LoadingSpinner';
import SuccessMessage from '../../components/common/SuccessMessage';
import { usePermissions } from '../../hooks/usePermissions';
import { clinicService } from '../../services/clinicService';
import { errorMessage, fieldErrors } from '../../services/api';

const defaults = {
  invoicePrefix: 'INV',
  nextInvoiceNumber: 1,
  taxPercent: 0,
  discountPercent: 0,
  paymentMethods: [],
  invoiceFooter: '',
  paymentTermsDays: '',
  includeClinicDetails: true,
};

const manualMethods = [
  ['cash', 'Cash at clinic'],
  ['bank_transfer', 'Bank transfer'],
  ['card', 'Card (external terminal)'],
  ['upi', 'UPI'],
  ['other', 'Other'],
];

const configuredMethods = [
  ...manualMethods,
  ['razorpay', 'Razorpay online'],
];

function loadRazorpayCheckout() {
  if (window.Razorpay) return Promise.resolve(true);

  return new Promise((resolve) => {
    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.async = true;
    script.onload = () => resolve(Boolean(window.Razorpay));
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
}

function formatAmount(value) {
  return Number(value || 0).toFixed(2);
}

function formatDate(value) {
  if (!value) return '—';

  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? '—'
    : date.toLocaleDateString();
}

/**
 * Reusable popup modal.
 */
function Modal({
  title,
  subtitle,
  onClose,
  children,
  maxWidth = 'max-w-4xl',
  saving = false,
}) {
  return (
    <div
      className="fixed inset-0 z-[100] overflow-y-auto bg-slate-950/60 p-3 backdrop-blur-sm sm:p-6"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !saving) {
          onClose();
        }
      }}
    >
      <div className="flex min-h-full items-center justify-center">
        <div
          role="dialog"
          aria-modal="true"
          aria-label={title}
          className={`relative my-auto w-full ${maxWidth} overflow-hidden rounded-2xl bg-white shadow-2xl`}
        >
          <div className="sticky top-0 z-10 flex items-start justify-between gap-4 border-b border-slate-200 bg-white px-5 py-4 sm:px-7">
            <div>
              <h2 className="text-xl font-semibold text-slate-900">
                {title}
              </h2>
              {subtitle && (
                <p className="mt-1 text-sm text-slate-500">
                  {subtitle}
                </p>
              )}
            </div>

            <button
              type="button"
              onClick={onClose}
              disabled={saving}
              aria-label="Close popup"
              className="rounded-lg p-2 text-slate-500 transition hover:bg-slate-100 hover:text-slate-800 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          <div className="max-h-[calc(100vh-130px)] overflow-y-auto p-5 sm:p-7">
            {children}
          </div>
        </div>
      </div>
    </div>
  );
}

export default function BillingConfiguration() {
  const { can } = usePermissions();

  const editable = can('billing.update');
  const canViewBilling = can('billing.view');

  const [branches, setBranches] = useState([]);
  const [branchId, setBranchId] = useState('');

  const [source, setSource] = useState('default');
  const [currency, setCurrency] = useState(null);
  const [form, setForm] = useState(defaults);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [error, setError] = useState('');
  const [errors, setErrors] = useState({});
  const [notice, setNotice] = useState('');

  const [invoices, setInvoices] = useState([]);
  const [patients, setPatients] = useState([]);

  const [invoiceForm, setInvoiceForm] = useState({
    patientId: '',
    description: '',
    quantity: 1,
    unitPrice: '',
  });

  const [paymentForm, setPaymentForm] = useState({});
  const [invoiceError, setInvoiceError] = useState('');
  const [invoiceBusy, setInvoiceBusy] = useState(false);

  const [configurationOpen, setConfigurationOpen] = useState(false);
  const [invoiceOpen, setInvoiceOpen] = useState(false);

  /**
   * Load invoices and patients.
   */
  const loadInvoices = useCallback(async () => {
    try {
      const [invoiceResponse, patientResponse] = await Promise.all([
        clinicService.invoices({ limit: 100 }),
        api.get('/clinic/operations/patients', {
          params: { limit: 100 },
        }),
      ]);

      setInvoices(invoiceResponse.data.items || []);

      setPatients(
        patientResponse.data.data?.items ||
        patientResponse.data.items ||
        []
      );

      setInvoiceError('');
    } catch (e) {
      setInvoiceError(errorMessage(e));
    }
  }, []);

  /**
   * Load active branches.
   */
  useEffect(() => {
    clinicService
      .branches()
      .then((res) => {
        const activeBranches = (res.data.branches || []).filter(
          (branch) => branch.status === 'active'
        );

        setBranches(activeBranches);
      })
      .catch(() => {});
  }, []);

  /**
   * Load invoice information when permitted.
   */
  useEffect(() => {
    if (canViewBilling) {
      loadInvoices();
    }
  }, [canViewBilling, loadInvoices]);

  /**
   * Load billing configuration for selected scope.
   */
  useEffect(() => {
    let mounted = true;

    setLoading(true);
    setError('');

    clinicService
      .billingSettings(branchId ? { branchId } : {})
      .then((res) => {
        if (!mounted) return;

        const settings = res.data.settings || {};

        setForm({
          ...defaults,
          ...settings,
          paymentMethods: settings.paymentMethods || [],
          paymentTermsDays: settings.paymentTermsDays ?? '',
        });

        setSource(res.data.source);
        setCurrency(res.data.currency);
      })
      .catch((e) => {
        if (mounted) setError(errorMessage(e));
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });

    return () => {
      mounted = false;
    };
  }, [branchId]);

  /**
   * Prevent background page scrolling while a popup is open.
   * Escape closes the active popup.
   */
  useEffect(() => {
    const popupOpen = configurationOpen || invoiceOpen;

    if (!popupOpen) return undefined;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleEscape = (event) => {
      if (event.key !== 'Escape' && event.key !== 'Esc') return;
      if (saving || invoiceBusy) return;

      setConfigurationOpen(false);
      setInvoiceOpen(false);
    };

    window.addEventListener('keydown', handleEscape);

    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', handleEscape);
    };
  }, [configurationOpen, invoiceOpen, saving, invoiceBusy]);

  const set = (key) => (event) => {
    setForm((old) => ({
      ...old,
      [key]: event.target.value,
    }));
  };

  /**
   * Save billing configuration.
   */
  const submitConfiguration = async (event) => {
    event.preventDefault();

    setSaving(true);
    setError('');
    setNotice('');
    setErrors({});

    const body = {
      ...form,
      nextInvoiceNumber: Number(form.nextInvoiceNumber),
      taxPercent: Number(form.taxPercent),
      discountPercent: Number(form.discountPercent),
      paymentTermsDays:
        form.paymentTermsDays === ''
          ? null
          : Number(form.paymentTermsDays),
    };

    try {
      const res = await clinicService.updateBillingSettings(
        body,
        branchId ? { branchId } : {}
      );

      const settings = res.data.settings || {};

      setForm({
        ...defaults,
        ...settings,
        paymentMethods: settings.paymentMethods || [],
        paymentTermsDays: settings.paymentTermsDays ?? '',
      });

      setSource(res.data.source);
      setCurrency(res.data.currency);

      setNotice('Billing configuration saved successfully.');
      setConfigurationOpen(false);
    } catch (e) {
      setErrors(fieldErrors(e));
      setError(errorMessage(e));
    } finally {
      setSaving(false);
    }
  };

  /**
   * Create invoice.
   */
  const createInvoice = async (event) => {
    event.preventDefault();

    setInvoiceBusy(true);
    setInvoiceError('');

    try {
      await clinicService.createInvoice({
        patientId: Number(invoiceForm.patientId),
        ...(branchId ? { branchId: Number(branchId) } : {}),
        items: [
          {
            description: invoiceForm.description.trim(),
            quantity: Number(invoiceForm.quantity),
            unitPrice: Number(invoiceForm.unitPrice),
          },
        ],
      });

      setInvoiceForm({
        patientId: '',
        description: '',
        quantity: 1,
        unitPrice: '',
      });

      setInvoiceOpen(false);

      await loadInvoices();

      setNotice('Invoice created successfully.');
    } catch (e) {
      setInvoiceError(errorMessage(e));
    } finally {
      setInvoiceBusy(false);
    }
  };

  /**
   * Record a manual payment.
   */
  const recordPayment = async (invoice) => {
    const payment = paymentForm[invoice.id] || {};

    if (!payment.amount || Number(payment.amount) <= 0) {
      setInvoiceError('Enter a valid payment amount.');
      return;
    }

    if (Number(payment.amount) > Number(invoice.balance)) {
      setInvoiceError('Payment amount cannot exceed the invoice balance.');
      return;
    }

    setInvoiceBusy(true);
    setInvoiceError('');

    try {
      await clinicService.recordInvoicePayment(invoice.id, {
        amount: Number(payment.amount),
        method: payment.method || 'cash',
        reference: payment.reference || undefined,
      });

      setPaymentForm((state) => ({
        ...state,
        [invoice.id]: {
          ...payment,
          amount: '',
        },
      }));

      await loadInvoices();
      setNotice('Payment recorded successfully.');
    } catch (e) {
      setInvoiceError(errorMessage(e));
    } finally {
      setInvoiceBusy(false);
    }
  };

  /**
   * Razorpay online payment.
   */
  const payWithRazorpay = async (invoice) => {
    setInvoiceBusy(true);
    setInvoiceError('');

    try {
      const response = await clinicService.createRazorpayOrder(invoice.id);
      const order = response.data.order;

      if (!await loadRazorpayCheckout()) {
        setInvoiceError(
          'Razorpay Checkout could not be loaded. Check your connection and try again.'
        );
        setInvoiceBusy(false);
        return;
      }

      const checkout = new window.Razorpay({
        key: order.keyId,
        amount: order.amount,
        currency: order.currency,
        name: 'ClinicSuite',
        description: `Invoice ${invoice.invoiceNumber}`,
        order_id: order.orderId,
        prefill: order.patient || {},

        handler: async (result) => {
          setInvoiceBusy(true);

          try {
            await clinicService.verifyRazorpayPayment(invoice.id, {
              orderId: result.razorpay_order_id,
              paymentId: result.razorpay_payment_id,
              signature: result.razorpay_signature,
            });

            await loadInvoices();
            setInvoiceError('');
            setNotice('Online payment verified successfully.');
          } catch (e) {
            setInvoiceError(errorMessage(e));
          } finally {
            setInvoiceBusy(false);
          }
        },

        modal: {
          ondismiss: () => setInvoiceBusy(false),
        },

        theme: {
          color: '#2563eb',
        },
      });

      checkout.on('payment.failed', (event) => {
        setInvoiceError(
          event.error?.description || 'Razorpay payment failed.'
        );

        setInvoiceBusy(false);
      });

      checkout.open();
    } catch (e) {
      setInvoiceError(errorMessage(e));
      setInvoiceBusy(false);
    }
  };

  if (loading) {
    return <LoadingSpinner />;
  }

  return (
    <div className="w-full min-w-0 space-y-6 pb-8">

      {/* PAGE HEADER */}
      <header className="flex flex-col justify-between gap-4 border-b border-slate-200 pb-5 lg:flex-row lg:items-center">
        <div className="flex items-start gap-3">
          <div className="rounded-xl bg-blue-50 p-3">
            <Receipt className="h-7 w-7 text-blue-700" />
          </div>

          <div>
            <h1 className="text-2xl font-bold text-slate-900">
              Billing & Invoices
            </h1>

            <p className="mt-1 text-sm text-slate-500">
              Manage billing settings, create patient invoices and track payments.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {editable && (
            <Button
              type="button"
              variant="secondary"
              icon={Settings}
              onClick={() => {
                setError('');
                setErrors({});
                setConfigurationOpen(true);
              }}
            >
              Billing Configuration
            </Button>
          )}

          {editable && (
            <Button
              type="button"
              icon={Plus}
              onClick={() => {
                setInvoiceError('');
                setInvoiceOpen(true);
              }}
            >
              Create Invoice
            </Button>
          )}
        </div>
      </header>

      <ErrorMessage>{error}</ErrorMessage>
      <SuccessMessage>{notice}</SuccessMessage>

      {/* BRANCH SCOPE */}
      <section className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="font-semibold text-slate-900">
            Billing scope
          </h2>

          <p className="mt-1 text-sm text-slate-500">
            Select whether to view clinic-wide billing or a particular branch.
          </p>
        </div>

        {branches.length > 0 ? (
          <select
            className="field w-full sm:max-w-xs"
            value={branchId}
            onChange={(event) => setBranchId(event.target.value)}
          >
            <option value="">Clinic default / All branches</option>

            {branches.map((branch) => (
              <option value={branch.id} key={branch.id}>
                {branch.name}
              </option>
            ))}
          </select>
        ) : (
          <span className="text-sm text-slate-500">
            Clinic-wide configuration
          </span>
        )}
      </section>

      {branchId && source === 'clinic_default' && (
        <div className="rounded-xl border border-blue-100 bg-blue-50 p-4 text-sm text-blue-800">
          This branch currently inherits the clinic default billing configuration.
          Saving a configuration for this branch will create a branch-specific override.
        </div>
      )}

      {source === 'default' && (
        <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm text-slate-600">
          No saved billing configuration was found. Default settings are currently being displayed.
        </div>
      )}

      {/* INVOICE SECTION */}
      {canViewBilling && (
        <section className="space-y-4">

          <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
            <div>
              <h2 className="text-xl font-semibold text-slate-900">
                Clinic invoices
              </h2>

              <p className="mt-1 text-sm text-slate-500">
                View invoices, outstanding balances and payment records.
              </p>
            </div>

            <button
              type="button"
              onClick={loadInvoices}
              className="inline-flex items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50"
            >
              <RefreshCw className="h-4 w-4" />
              Refresh invoices
            </button>
          </div>

          <ErrorMessage>{invoiceError}</ErrorMessage>

          {/* INVOICE TABLE */}
          <div className="w-full overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[1050px] divide-y divide-slate-100">
                <thead className="bg-slate-50">
                  <tr>
                    {[
                      'Invoice',
                      'Patient',
                      'Date',
                      'Total',
                      'Paid',
                      'Balance',
                      'Status',
                      'Payment',
                    ].map((label) => (
                      <th className="th whitespace-nowrap" key={label}>
                        {label}
                      </th>
                    ))}
                  </tr>
                </thead>

                <tbody className="divide-y divide-slate-100">
                  {invoices.map((invoice) => (
                    <tr key={invoice.id} className="hover:bg-slate-50/70">
                      <td className="td whitespace-nowrap font-semibold text-blue-700">
                        {invoice.invoiceNumber}
                      </td>

                      <td className="td">
                        <div className="font-medium text-slate-800">
                          {invoice.patient?.firstName}{' '}
                          {invoice.patient?.lastName}
                        </div>
                      </td>

                      <td className="td whitespace-nowrap">
                        {formatDate(invoice.createdAt)}
                      </td>

                      <td className="td whitespace-nowrap font-medium">
                        {currency || ''} {formatAmount(invoice.total)}
                      </td>

                      <td className="td whitespace-nowrap text-emerald-700">
                        {currency || ''} {formatAmount(invoice.paidAmount)}
                      </td>

                      <td className="td whitespace-nowrap font-medium text-rose-700">
                        {currency || ''} {formatAmount(invoice.balance)}
                      </td>

                      <td className="td">
                        <span
                          className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold capitalize ${
                            invoice.status === 'paid'
                              ? 'bg-emerald-100 text-emerald-700'
                              : invoice.status === 'cancelled'
                                ? 'bg-slate-100 text-slate-600'
                                : invoice.status === 'overdue'
                                  ? 'bg-rose-100 text-rose-700'
                                  : 'bg-amber-100 text-amber-700'
                          }`}
                        >
                          {invoice.status}
                        </span>
                      </td>

                      <td className="td">
                        {editable && Number(invoice.balance) > 0 ? (
                          <div className="flex min-w-[360px] flex-wrap items-center gap-2">
                            <input
                              aria-label="Payment amount"
                              className="field w-24"
                              type="number"
                              min="0.01"
                              max={invoice.balance}
                              step="0.01"
                              placeholder="Amount"
                              value={paymentForm[invoice.id]?.amount || ''}
                              onChange={(event) =>
                                setPaymentForm((state) => ({
                                  ...state,
                                  [invoice.id]: {
                                    ...state[invoice.id],
                                    amount: event.target.value,
                                  },
                                }))
                              }
                            />

                            <select
                              aria-label="Payment method"
                              className="field w-36"
                              value={
                                paymentForm[invoice.id]?.method || 'cash'
                              }
                              onChange={(event) =>
                                setPaymentForm((state) => ({
                                  ...state,
                                  [invoice.id]: {
                                    ...state[invoice.id],
                                    method: event.target.value,
                                  },
                                }))
                              }
                            >
                              {manualMethods.map(([value, label]) => (
                                <option key={value} value={value}>
                                  {label}
                                </option>
                              ))}
                            </select>

                            <Button
                              size="sm"
                              disabled={invoiceBusy}
                              onClick={() => recordPayment(invoice)}
                              icon={CreditCard}
                            >
                              Record
                            </Button>

                            {form.paymentMethods.includes('razorpay') && (
                              <Button
                                size="sm"
                                variant="secondary"
                                disabled={invoiceBusy || currency !== 'INR'}
                                onClick={() => payWithRazorpay(invoice)}
                                icon={CreditCard}
                              >
                                Pay online
                              </Button>
                            )}
                          </div>
                        ) : (
                          <span className="text-sm text-slate-400">
                            {Number(invoice.balance) <= 0
                              ? 'Fully paid'
                              : 'View only'}
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}

                  {!invoices.length && (
                    <tr>
                      <td
                        className="px-6 py-14 text-center"
                        colSpan="8"
                      >
                        <div className="mx-auto flex max-w-sm flex-col items-center">
                          <div className="rounded-full bg-slate-100 p-4">
                            <Receipt className="h-8 w-8 text-slate-400" />
                          </div>

                          <h3 className="mt-4 font-semibold text-slate-800">
                            No invoices found
                          </h3>

                          <p className="mt-1 text-sm text-slate-500">
                            Create an invoice for a patient to see it here.
                          </p>

                          {editable && (
                            <Button
                              type="button"
                              icon={Plus}
                              onClick={() => setInvoiceOpen(true)}
                              className="mt-4"
                            >
                              Create first invoice
                            </Button>
                          )}
                        </div>
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>

          <p className="text-xs text-slate-500">
            Recording a payment logs an amount reported as received by clinic staff.
            It does not independently charge a card or verify a bank transfer.
            Razorpay payments are verified through the configured payment gateway.
          </p>
        </section>
      )}

      {/* BILLING CONFIGURATION POPUP */}
      {configurationOpen && (
        <Modal
          title="Billing Configuration"
          subtitle="Configure invoice numbering, taxes, discounts and accepted payment methods."
          onClose={() => !saving && setConfigurationOpen(false)}
          maxWidth="max-w-5xl"
          saving={saving}
        >
          <form onSubmit={submitConfiguration} className="space-y-6">

            <ErrorMessage>{error}</ErrorMessage>

            {/* NUMBERING AND TAX */}
            <section className="rounded-xl border border-slate-200 p-5">
              <h3 className="mb-4 font-semibold text-slate-900">
                Invoice numbering and tax
              </h3>

              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">

                <label className="text-sm font-medium text-slate-700">
                  Invoice prefix

                  <input
                    className="field mt-1"
                    value={form.invoicePrefix}
                    onChange={(event) =>
                      setForm((old) => ({
                        ...old,
                        invoicePrefix: event.target.value.toUpperCase(),
                      }))
                    }
                    maxLength={20}
                    disabled={!editable}
                  />

                  {errors.invoicePrefix && (
                    <span className="mt-1 block text-xs text-red-600">
                      {errors.invoicePrefix}
                    </span>
                  )}
                </label>

                <label className="text-sm font-medium text-slate-700">
                  Next invoice number

                  <input
                    className="field mt-1"
                    type="number"
                    min="1"
                    value={form.nextInvoiceNumber}
                    onChange={set('nextInvoiceNumber')}
                    disabled={!editable}
                  />

                  {errors.nextInvoiceNumber && (
                    <span className="mt-1 block text-xs text-red-600">
                      {errors.nextInvoiceNumber}
                    </span>
                  )}
                </label>

                <label className="text-sm font-medium text-slate-700">
                  Tax rate (%)

                  <input
                    className="field mt-1"
                    type="number"
                    min="0"
                    max="100"
                    step="0.01"
                    value={form.taxPercent}
                    onChange={set('taxPercent')}
                    disabled={!editable}
                  />

                  {errors.taxPercent && (
                    <span className="mt-1 block text-xs text-red-600">
                      {errors.taxPercent}
                    </span>
                  )}
                </label>

                <label className="text-sm font-medium text-slate-700">
                  Maximum configured discount (%)

                  <input
                    className="field mt-1"
                    type="number"
                    min="0"
                    max="100"
                    step="0.01"
                    value={form.discountPercent}
                    onChange={set('discountPercent')}
                    disabled={!editable}
                  />

                  {errors.discountPercent && (
                    <span className="mt-1 block text-xs text-red-600">
                      {errors.discountPercent}
                    </span>
                  )}
                </label>

                <label className="text-sm font-medium text-slate-700">
                  Payment terms (days)

                  <input
                    className="field mt-1"
                    type="number"
                    min="0"
                    max="365"
                    value={form.paymentTermsDays}
                    onChange={set('paymentTermsDays')}
                    disabled={!editable}
                  />
                </label>

                <div className="flex flex-col justify-end gap-2 text-sm">
                  <span className="text-slate-500">
                    Invoice currency
                  </span>

                  <div className="font-semibold text-slate-800">
                    {currency || 'Not configured'}
                  </div>

                  <Link
                    className="text-primary-700 hover:underline"
                    to="/clinic/settings"
                    onClick={() => setConfigurationOpen(false)}
                  >
                    Change clinic currency
                  </Link>
                </div>
              </div>

              <label className="mt-5 flex items-center gap-2 border-t border-slate-100 pt-4 text-sm text-slate-700">
                <input
                  type="checkbox"
                  checked={Boolean(form.includeClinicDetails)}
                  onChange={(event) =>
                    setForm((old) => ({
                      ...old,
                      includeClinicDetails: event.target.checked,
                    }))
                  }
                  disabled={!editable}
                />

                Include clinic details on invoices
              </label>
            </section>

            {/* PAYMENT METHODS */}
            <section className="rounded-xl border border-slate-200 p-5">
              <h3 className="font-semibold text-slate-900">
                Accepted payment methods
              </h3>

              <p className="mt-1 text-sm text-slate-500">
                Select the payment methods your clinic accepts.
              </p>

              <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {configuredMethods.map(([value, label]) => (
                  <label
                    className="flex items-center gap-3 rounded-lg border border-slate-200 p-3 text-sm text-slate-700 hover:bg-slate-50"
                    key={value}
                  >
                    <input
                      type="checkbox"
                      checked={form.paymentMethods.includes(value)}
                      onChange={(event) =>
                        setForm((old) => ({
                          ...old,
                          paymentMethods: event.target.checked
                            ? [...old.paymentMethods, value]
                            : old.paymentMethods.filter(
                                (method) => method !== value
                              ),
                        }))
                      }
                      disabled={!editable}
                    />

                    {label}
                  </label>
                ))}
              </div>

              {form.paymentMethods.includes('razorpay') && (
                <p className="mt-4 rounded-lg bg-blue-50 p-3 text-xs text-blue-800">
                  Razorpay checkout requires RAZORPAY_KEY_ID and
                  RAZORPAY_KEY_SECRET in the backend environment.
                </p>
              )}
            </section>

            {/* INVOICE FOOTER */}
            <section className="rounded-xl border border-slate-200 p-5">
              <h3 className="font-semibold text-slate-900">
                Invoice footer
              </h3>

              <p className="mt-1 text-sm text-slate-500">
                Add payment instructions, clinic policies or a thank-you message.
              </p>

              <textarea
                className="field mt-4 min-h-28"
                value={form.invoiceFooter || ''}
                onChange={set('invoiceFooter')}
                maxLength={2000}
                disabled={!editable}
                placeholder="Enter invoice footer text..."
              />

              <p className="mt-2 text-xs text-slate-500">
                No card details are stored by ClinicSuite. Razorpay securely handles checkout.
              </p>
            </section>

            {/* ACTIONS */}
            <div className="flex flex-col-reverse justify-end gap-3 border-t border-slate-200 pt-5 sm:flex-row">
              <Button
                type="button"
                variant="secondary"
                disabled={saving}
                onClick={() => setConfigurationOpen(false)}
              >
                Cancel
              </Button>

              {editable && (
                <Button
                  type="submit"
                  loading={saving}
                  icon={Save}
                >
                  Save Billing Configuration
                </Button>
              )}
            </div>
          </form>
        </Modal>
      )}

      {/* CREATE INVOICE POPUP */}
      {invoiceOpen && (
        <Modal
          title="Create Invoice"
          subtitle="Select a patient and enter the service or item to add to the invoice."
          onClose={() => !invoiceBusy && setInvoiceOpen(false)}
          maxWidth="max-w-3xl"
          saving={invoiceBusy}
        >
          <form onSubmit={createInvoice} className="space-y-6">

            <ErrorMessage>{invoiceError}</ErrorMessage>

            <section className="rounded-xl border border-slate-200 p-5">
              <div className="mb-5 flex items-center gap-3">
                <div className="rounded-lg bg-blue-50 p-2.5">
                  <FilePlus2 className="h-5 w-5 text-blue-700" />
                </div>

                <div>
                  <h3 className="font-semibold text-slate-900">
                    Invoice details
                  </h3>

                  <p className="text-sm text-slate-500">
                    Enter the patient and billing item information.
                  </p>
                </div>
              </div>

              <div className="space-y-4">

                <label className="block text-sm font-medium text-slate-700">
                  Select patient
                  <span className="text-rose-600"> *</span>

                  <select
                    className="field mt-1"
                    required
                    value={invoiceForm.patientId}
                    onChange={(event) =>
                      setInvoiceForm((old) => ({
                        ...old,
                        patientId: event.target.value,
                      }))
                    }
                  >
                    <option value="">Select patient</option>

                    {patients.map((patient) => (
                      <option key={patient.id} value={patient.id}>
                        {patient.firstName} {patient.lastName}
                        {patient.patientNumber
                          ? ` · ${patient.patientNumber}`
                          : ''}
                      </option>
                    ))}
                  </select>

                  {!patients.length && (
                    <span className="mt-1 block text-xs text-amber-700">
                      No patients are available. Register a patient before creating an invoice.
                    </span>
                  )}
                </label>

                <label className="block text-sm font-medium text-slate-700">
                  Service or item description
                  <span className="text-rose-600"> *</span>

                  <input
                    className="field mt-1"
                    required
                    maxLength={180}
                    placeholder="e.g. Consultation fee, Blood test, Dental cleaning"
                    value={invoiceForm.description}
                    onChange={(event) =>
                      setInvoiceForm((old) => ({
                        ...old,
                        description: event.target.value,
                      }))
                    }
                  />
                </label>

                <div className="grid gap-4 sm:grid-cols-2">
                  <label className="block text-sm font-medium text-slate-700">
                    Quantity
                    <span className="text-rose-600"> *</span>

                    <input
                      className="field mt-1"
                      required
                      type="number"
                      min="1"
                      max="10000"
                      step="1"
                      value={invoiceForm.quantity}
                      onChange={(event) =>
                        setInvoiceForm((old) => ({
                          ...old,
                          quantity: event.target.value,
                        }))
                      }
                    />
                  </label>

                  <label className="block text-sm font-medium text-slate-700">
                    Unit price ({currency || 'Currency'})
                    <span className="text-rose-600"> *</span>

                    <input
                      className="field mt-1"
                      required
                      type="number"
                      min="0"
                      step="0.01"
                      placeholder="Enter amount"
                      value={invoiceForm.unitPrice}
                      onChange={(event) =>
                        setInvoiceForm((old) => ({
                          ...old,
                          unitPrice: event.target.value,
                        }))
                      }
                    />
                  </label>
                </div>

                <div className="rounded-lg bg-slate-50 p-4">
                  <div className="flex items-center justify-between text-sm text-slate-600">
                    <span>Subtotal</span>

                    <span className="font-semibold text-slate-900">
                      {currency || ''}{' '}
                      {formatAmount(
                        Number(invoiceForm.quantity || 0) *
                        Number(invoiceForm.unitPrice || 0)
                      )}
                    </span>
                  </div>

                  <p className="mt-2 text-xs text-slate-500">
                    Final invoice totals, taxes and applicable discounts are calculated by the billing backend.
                  </p>
                </div>
              </div>
            </section>

            <div className="flex flex-col-reverse justify-end gap-3 border-t border-slate-200 pt-5 sm:flex-row">
              <Button
                type="button"
                variant="secondary"
                disabled={invoiceBusy}
                onClick={() => setInvoiceOpen(false)}
              >
                Cancel
              </Button>

              <Button
                type="submit"
                loading={invoiceBusy}
                disabled={!patients.length}
                icon={Plus}
              >
                Create Invoice
              </Button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}
