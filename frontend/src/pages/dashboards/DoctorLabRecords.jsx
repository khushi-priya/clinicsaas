import { useCallback, useEffect, useState } from 'react';
import { FileCheck2, FlaskConical, RefreshCw } from 'lucide-react';
import Button from '../../components/common/Button';
import ErrorMessage from '../../components/common/ErrorMessage';
import LoadingSpinner from '../../components/common/LoadingSpinner';
import { clinicService } from '../../services/clinicService';
import { errorMessage } from '../../services/api';

const patientName = (patient) => `${patient?.firstName || ''} ${patient?.lastName || ''}`.trim() || 'Patient';
const pretty = (value) => String(value || 'unknown').replaceAll('_', ' ');

export default function DoctorLabRecords() {
  const [orders, setOrders] = useState([]); const [reports, setReports] = useState([]);
  const [loading, setLoading] = useState(true); const [errors, setErrors] = useState([]);
  const load = useCallback(async () => {
    setLoading(true);
    const [orderResult, reportResult] = await Promise.allSettled([clinicService.labOrders(), clinicService.labReports()]);
    const failures = [];
    if (orderResult.status === 'fulfilled') setOrders(orderResult.value.data || []); else failures.push(`Orders: ${errorMessage(orderResult.reason)}`);
    if (reportResult.status === 'fulfilled') setReports(reportResult.value.data || []); else failures.push(`Finalized reports: ${errorMessage(reportResult.reason)}`);
    setErrors(failures); setLoading(false);
  }, []);
  useEffect(() => { load(); }, [load]);

  return <main className="space-y-5">
    <header className="card flex flex-wrap items-center justify-between gap-4 p-5 sm:p-6"><div><p className="text-sm font-medium text-primary-700">Clinical records</p><h1 className="mt-1 text-2xl font-semibold text-slate-900">Lab Orders &amp; Results</h1><p className="mt-1 text-sm text-slate-500">Orders are limited to your assigned patients and authorized branches. Only finalized reports are shown as results.</p></div><Button variant="secondary" icon={RefreshCw} disabled={loading} onClick={load}>Refresh</Button></header>
    {errors.map((message) => <ErrorMessage key={message}>{message} · Use Refresh to retry.</ErrorMessage>)}
    {loading && !orders.length && !reports.length ? <LoadingSpinner /> : <>
      <section className="card overflow-hidden"><header className="flex items-center gap-2 border-b border-slate-100 p-4"><FlaskConical className="h-5 w-5 text-primary-700"/><h2 className="font-semibold">My laboratory orders</h2></header>
        {orders.length ? <div className="overflow-x-auto"><table className="min-w-full text-left text-sm"><thead className="bg-slate-50 text-xs uppercase text-slate-500"><tr>{['Order','Patient','Tests and finalized results','Branch','Priority','Status'].map((label) => <th className="px-4 py-3" key={label}>{label}</th>)}</tr></thead><tbody className="divide-y divide-slate-100">{orders.map((order) => <tr key={order.id}><td className="px-4 py-3 font-medium">LAB-{order.id}<span className="block text-xs font-normal text-slate-500">{new Date(order.createdAt).toLocaleDateString()}</span></td><td className="px-4 py-3">{patientName(order.patient)}<span className="block text-xs text-slate-500">{order.patient?.patientNumber}</span></td><td className="px-4 py-3">{order.items?.map((item) => <div className="mb-2 last:mb-0" key={item.id}><p>{item.test?.name || 'Laboratory test'} · <span className="capitalize text-slate-500">{pretty(item.status)}</span></p>{item.result?.status === 'finalized' && <p className="mt-1 text-xs text-emerald-700">Final result: {item.result.value || JSON.stringify(item.result.parameters)} {item.result.unit || ''}</p>}</div>)}</td><td className="px-4 py-3">{order.branch?.name || '—'}</td><td className="px-4 py-3 capitalize">{pretty(order.priority)}</td><td className="px-4 py-3 capitalize">{pretty(order.status)}</td></tr>)}</tbody></table></div> : <p className="p-8 text-center text-sm text-slate-500">No laboratory orders are linked to your assigned patients.</p>}
      </section>
      <section className="card overflow-hidden"><header className="flex items-center gap-2 border-b border-slate-100 p-4"><FileCheck2 className="h-5 w-5 text-primary-700"/><h2 className="font-semibold">Finalized laboratory reports</h2></header>
        {reports.length ? <div className="overflow-x-auto"><table className="min-w-full text-left text-sm"><thead className="bg-slate-50 text-xs uppercase text-slate-500"><tr>{['Report','Patient','Test','Result','Branch','Finalized'].map((label) => <th className="px-4 py-3" key={label}>{label}</th>)}</tr></thead><tbody className="divide-y divide-slate-100">{reports.map((report) => <tr key={report.id}><td className="px-4 py-3 font-medium">{report.reportNumber}</td><td className="px-4 py-3">{patientName(report.order?.patient)}<span className="block text-xs text-slate-500">{report.order?.patient?.patientNumber}</span></td><td className="px-4 py-3">{report.orderItem?.test?.name || 'Laboratory test'}</td><td className="px-4 py-3">{report.result?.value || JSON.stringify(report.result?.parameters)} {report.result?.unit || ''}</td><td className="px-4 py-3">{report.branch?.name || '—'}</td><td className="px-4 py-3">{report.finalizedAt ? new Date(report.finalizedAt).toLocaleString() : '—'}</td></tr>)}</tbody></table></div> : <p className="p-8 text-center text-sm text-slate-500">No finalized laboratory reports are available for your patients.</p>}
      </section>
    </>}
  </main>;
}
