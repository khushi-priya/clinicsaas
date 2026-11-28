import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Receipt, Save, Plus, CreditCard } from 'lucide-react';
import { useCallback } from 'react';
import api from '../../services/api';
import Button from '../../components/common/Button';
import ErrorMessage from '../../components/common/ErrorMessage';
import LoadingSpinner from '../../components/common/LoadingSpinner';
import SuccessMessage from '../../components/common/SuccessMessage';
import { usePermissions } from '../../hooks/usePermissions';
import { clinicService } from '../../services/clinicService';
import { errorMessage, fieldErrors } from '../../services/api';

const defaults = { invoicePrefix: 'INV', nextInvoiceNumber: 1, taxPercent: 0, discountPercent: 0, paymentMethods: [], invoiceFooter: '', paymentTermsDays: '', includeClinicDetails: true };
const manualMethods = [['cash', 'Cash at clinic (COD)'], ['bank_transfer', 'Bank transfer'], ['card', 'Card (external terminal)'], ['upi', 'UPI'], ['other', 'Other']];
const configuredMethods = [...manualMethods, ['razorpay', 'Razorpay online']];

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

export default function BillingConfiguration() {
  const { can } = usePermissions();
  const editable = can('billing.update');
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
  const [invoiceForm, setInvoiceForm] = useState({ patientId: '', description: '', quantity: 1, unitPrice: '' });
  const [paymentForm, setPaymentForm] = useState({});
  const [invoiceError, setInvoiceError] = useState('');
  const [invoiceBusy, setInvoiceBusy] = useState(false);
  const loadInvoices = useCallback(async () => {
    try {
      const [invoiceResponse, patientResponse] = await Promise.all([
        clinicService.invoices({ limit: 100 }), api.get('/clinic/operations/patients', { params: { limit: 100 } }),
      ]);
      setInvoices(invoiceResponse.data.items || []); setPatients(patientResponse.data.data?.items || patientResponse.data.items || []); setInvoiceError('');
    } catch (e) { setInvoiceError(errorMessage(e)); }
  }, []);

  useEffect(() => { clinicService.branches().then((res) => setBranches(res.data.branches.filter((branch) => branch.status === 'active'))).catch(() => {}); }, []);
  useEffect(() => { if (can('billing.view')) loadInvoices(); }, [can, loadInvoices]);
  useEffect(() => {
    setLoading(true);
    clinicService.billingSettings(branchId ? { branchId } : {}).then((res) => {
      setForm({ ...defaults, ...res.data.settings, paymentTermsDays: res.data.settings.paymentTermsDays ?? '' });
      setSource(res.data.source); setCurrency(res.data.currency); setError('');
    }).catch((e) => setError(errorMessage(e))).finally(() => setLoading(false));
  }, [branchId]);
  const set = (key) => (event) => setForm((old) => ({ ...old, [key]: event.target.value }));
  const submit = async (event) => {
    event.preventDefault(); setSaving(true); setError(''); setNotice(''); setErrors({});
    const body = { ...form, nextInvoiceNumber: Number(form.nextInvoiceNumber), taxPercent: Number(form.taxPercent), discountPercent: Number(form.discountPercent), paymentTermsDays: form.paymentTermsDays === '' ? null : Number(form.paymentTermsDays) };
    try { const res = await clinicService.updateBillingSettings(body, branchId ? { branchId } : {}); setForm({ ...defaults, ...res.data.settings, paymentTermsDays: res.data.settings.paymentTermsDays ?? '' }); setSource(res.data.source); setCurrency(res.data.currency); setNotice('Billing configuration saved.'); }
    catch (e) { setErrors(fieldErrors(e)); setError(errorMessage(e)); }
    finally { setSaving(false); }
  };
  const createInvoice = async (event) => {
    event.preventDefault(); setInvoiceBusy(true); setInvoiceError('');
    try {
      await clinicService.createInvoice({ patientId: Number(invoiceForm.patientId), ...(branchId ? { branchId: Number(branchId) } : {}), items: [{ description: invoiceForm.description, quantity: Number(invoiceForm.quantity), unitPrice: Number(invoiceForm.unitPrice) }] });
      setInvoiceForm({ patientId: '', description: '', quantity: 1, unitPrice: '' }); await loadInvoices();
    } catch (e) { setInvoiceError(errorMessage(e)); } finally { setInvoiceBusy(false); }
  };
  const recordPayment = async (invoice) => {
    const form = paymentForm[invoice.id] || {};
    if (!form.amount) return setInvoiceError('Enter the payment amount to record.');
    setInvoiceBusy(true); setInvoiceError('');
    try { await clinicService.recordInvoicePayment(invoice.id, { amount: Number(form.amount), method: form.method || 'cash', reference: form.reference || undefined }); setPaymentForm((state) => ({ ...state, [invoice.id]: { ...form, amount: '' } })); await loadInvoices(); }
    catch (e) { setInvoiceError(errorMessage(e)); } finally { setInvoiceBusy(false); }
  };
  const payWithRazorpay = async (invoice) => {
    setInvoiceBusy(true); setInvoiceError('');
    try {
      const response = await clinicService.createRazorpayOrder(invoice.id);
      const order = response.data.order;
      if (!await loadRazorpayCheckout()) { setInvoiceError('Razorpay Checkout could not be loaded. Check your connection and try again.'); setInvoiceBusy(false); return; }
      const checkout = new window.Razorpay({
        key: order.keyId, amount: order.amount, currency: order.currency,
        name: 'ClinicSuite', description: `Invoice ${invoice.invoiceNumber}`, order_id: order.orderId,
        prefill: order.patient || {},
        handler: async (result) => {
          setInvoiceBusy(true);
          try { await clinicService.verifyRazorpayPayment(invoice.id, { orderId: result.razorpay_order_id, paymentId: result.razorpay_payment_id, signature: result.razorpay_signature }); await loadInvoices(); setInvoiceError(''); }
          catch (e) { setInvoiceError(errorMessage(e)); }
          finally { setInvoiceBusy(false); }
        },
        modal: { ondismiss: () => setInvoiceBusy(false) },
        theme: { color: '#2563eb' },
      });
      checkout.on('payment.failed', (event) => { setInvoiceError(event.error?.description || 'Razorpay payment failed.'); setInvoiceBusy(false); });
      checkout.open();
    } catch (e) { setInvoiceError(errorMessage(e)); setInvoiceBusy(false); }
  };
  if (loading) return <LoadingSpinner />;
  return <div className="mx-auto max-w-4xl space-y-6">
    <header><div className="flex items-center gap-2"><Receipt className="h-6 w-6 text-primary-700" /><h1 className="text-2xl font-semibold text-slate-900">Billing configuration</h1></div><p className="mt-1 text-sm text-slate-500">Configure invoice defaults. These settings do not process payments or create invoices.</p></header>
    <ErrorMessage>{error}</ErrorMessage><SuccessMessage>{notice}</SuccessMessage>
    {branches.length > 0 && <label className="block max-w-sm text-sm font-medium text-slate-700">Configuration scope<select className="field mt-1" value={branchId} onChange={(e) => setBranchId(e.target.value)}><option value="">Clinic default</option>{branches.map((branch) => <option value={branch.id} key={branch.id}>{branch.name}</option>)}</select></label>}
    {branchId && source === 'clinic_default' && <p className="rounded-xl bg-blue-50 p-3 text-sm text-blue-800">This branch currently inherits the clinic default. Saving creates a branch-specific override.</p>}
    {source === 'default' && <p className="rounded-xl bg-slate-50 p-3 text-sm text-slate-600">No saved configuration yet. Defaults shown below are only configuration defaults.</p>}
    <form onSubmit={submit} className="space-y-5">
      <section className="card grid gap-4 p-5 sm:grid-cols-2"><h2 className="font-semibold text-slate-900 sm:col-span-2">Invoice numbering and tax</h2>
        <label className="text-sm text-slate-700">Invoice prefix<input className="field mt-1 uppercase" value={form.invoicePrefix} onChange={(e) => setForm((old) => ({ ...old, invoicePrefix: e.target.value.toUpperCase() }))} maxLength={20} disabled={!editable}/>{errors.invoicePrefix && <span className="mt-1 block text-xs text-red-600">{errors.invoicePrefix}</span>}</label>
        <label className="text-sm text-slate-700">Next invoice number<input className="field mt-1" type="number" min="1" value={form.nextInvoiceNumber} onChange={set('nextInvoiceNumber')} disabled={!editable}/>{errors.nextInvoiceNumber && <span className="mt-1 block text-xs text-red-600">{errors.nextInvoiceNumber}</span>}</label>
        <label className="text-sm text-slate-700">Tax rate (%)<input className="field mt-1" type="number" min="0" max="100" step="0.01" value={form.taxPercent} onChange={set('taxPercent')} disabled={!editable}/>{errors.taxPercent && <span className="mt-1 block text-xs text-red-600">{errors.taxPercent}</span>}</label>
        <label className="text-sm text-slate-700">Maximum configured discount (%)<input className="field mt-1" type="number" min="0" max="100" step="0.01" value={form.discountPercent} onChange={set('discountPercent')} disabled={!editable}/>{errors.discountPercent && <span className="mt-1 block text-xs text-red-600">{errors.discountPercent}</span>}</label>
        <label className="text-sm text-slate-700">Payment terms (days)<input className="field mt-1" type="number" min="0" max="365" value={form.paymentTermsDays} onChange={set('paymentTermsDays')} disabled={!editable}/></label>
        <p className="self-end pb-3 text-sm text-slate-600">Currency: {currency || 'Not configured'} <Link className="ml-1 text-primary-700 hover:underline" to="/clinic/settings">Change clinic currency</Link></p>
        <label className="flex items-center gap-2 self-end pb-3 text-sm text-slate-700"><input type="checkbox" checked={Boolean(form.includeClinicDetails)} onChange={(e) => setForm((old) => ({ ...old, includeClinicDetails: e.target.checked }))} disabled={!editable}/>Include clinic details on invoices</label>
      </section>
      <section className="card space-y-4 p-5"><h2 className="font-semibold text-slate-900">Accepted payment methods</h2><div className="flex flex-wrap gap-4">{configuredMethods.map(([value, label]) => <label className="flex items-center gap-2 text-sm text-slate-700" key={value}><input type="checkbox" checked={form.paymentMethods.includes(value)} onChange={(e) => setForm((old) => ({ ...old, paymentMethods: e.target.checked ? [...old.paymentMethods, value] : old.paymentMethods.filter((method) => method !== value) }))} disabled={!editable}/>{label}</label>)}</div>{form.paymentMethods.includes('razorpay') && <p className="text-xs text-slate-500">Razorpay checkout requires RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET in the backend environment.</p>}</section>
      <section className="card space-y-3 p-5"><h2 className="font-semibold text-slate-900">Invoice footer</h2><textarea className="field min-h-24" value={form.invoiceFooter || ''} onChange={set('invoiceFooter')} maxLength={2000} disabled={!editable}/><p className="text-xs text-slate-500">No card details are stored by ClinicSuite. Razorpay securely handles checkout.</p></section>
      {editable && <div className="flex justify-end"><Button type="submit" loading={saving} icon={Save}>Save billing configuration</Button></div>}
    </form>
    {can('billing.view') && <section className="space-y-4 border-t border-slate-200 pt-6">
      <header><h2 className="text-xl font-semibold text-slate-900">Clinic invoices</h2><p className="mt-1 text-sm text-slate-500">Create invoices for clinic patients and record payments received through your configured methods.</p></header>
      <ErrorMessage>{invoiceError}</ErrorMessage>
      {editable && <form onSubmit={createInvoice} className="card grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-5">
        <select className="field" required value={invoiceForm.patientId} onChange={(e) => setInvoiceForm({ ...invoiceForm, patientId: e.target.value })}><option value="">Select patient</option>{patients.map((p) => <option key={p.id} value={p.id}>{p.firstName} {p.lastName} · {p.patientNumber}</option>)}</select>
        <input className="field" required maxLength={180} placeholder="Service or item" value={invoiceForm.description} onChange={(e) => setInvoiceForm({ ...invoiceForm, description: e.target.value })}/>
        <input className="field" required type="number" min="1" max="10000" placeholder="Quantity" value={invoiceForm.quantity} onChange={(e) => setInvoiceForm({ ...invoiceForm, quantity: e.target.value })}/>
        <input className="field" required type="number" min="0" step="0.01" placeholder="Unit price" value={invoiceForm.unitPrice} onChange={(e) => setInvoiceForm({ ...invoiceForm, unitPrice: e.target.value })}/>
        <Button type="submit" loading={invoiceBusy} icon={Plus}>Create invoice</Button>
      </form>}
      <div className="card overflow-x-auto"><table className="min-w-full divide-y divide-slate-100"><thead className="bg-slate-50"><tr>{['Invoice','Patient','Date','Total','Paid','Balance','Status','Payment'].map((label) => <th className="th" key={label}>{label}</th>)}</tr></thead><tbody className="divide-y divide-slate-100">{invoices.map((invoice) => <tr key={invoice.id}><td className="td font-medium">{invoice.invoiceNumber}</td><td className="td">{invoice.patient?.firstName} {invoice.patient?.lastName}</td><td className="td">{new Date(invoice.createdAt).toLocaleDateString()}</td><td className="td">{currency || ''} {invoice.total.toFixed(2)}</td><td className="td">{currency || ''} {invoice.paidAmount.toFixed(2)}</td><td className="td">{currency || ''} {invoice.balance.toFixed(2)}</td><td className="td capitalize">{invoice.status}</td><td className="td">{editable && invoice.balance > 0 && <div className="flex min-w-64 flex-wrap items-center gap-2"><input aria-label="Payment amount" className="field w-24" type="number" min="0.01" max={invoice.balance} step="0.01" placeholder="Amount" value={paymentForm[invoice.id]?.amount || ''} onChange={(e) => setPaymentForm({ ...paymentForm, [invoice.id]: { ...paymentForm[invoice.id], amount: e.target.value } })}/><select aria-label="Payment method" className="field w-36" value={paymentForm[invoice.id]?.method || 'cash'} onChange={(e) => setPaymentForm({ ...paymentForm, [invoice.id]: { ...paymentForm[invoice.id], method: e.target.value } })}>{manualMethods.map(([value,label]) => <option key={value} value={value}>{label}</option>)}</select><Button size="sm" disabled={invoiceBusy} onClick={() => recordPayment(invoice)} icon={CreditCard}>Record</Button>{form.paymentMethods.includes('razorpay') && <Button size="sm" variant="secondary" disabled={invoiceBusy || currency !== 'INR'} onClick={() => payWithRazorpay(invoice)} icon={CreditCard}>Pay online</Button>}</div>}</td></tr>)}{!invoices.length && <tr><td className="td py-8 text-center text-slate-500" colSpan="8">No clinic invoices yet.</td></tr>}</tbody></table></div>
      <p className="text-xs text-slate-500">Recording a payment logs a payment reported as received by clinic staff. This does not charge a card or verify a bank transfer with a payment gateway.</p>
    </section>}
  </div>;
}
