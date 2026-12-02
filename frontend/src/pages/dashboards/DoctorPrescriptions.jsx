import { useCallback, useEffect, useState } from 'react';
import { FileText, RefreshCw } from 'lucide-react';
import Button from '../../components/common/Button';
import ErrorMessage from '../../components/common/ErrorMessage';
import LoadingSpinner from '../../components/common/LoadingSpinner';
import { clinicService } from '../../services/clinicService';
import { errorMessage } from '../../services/api';

export default function DoctorPrescriptions() {
  const [rows, setRows] = useState([]); const [loading, setLoading] = useState(true); const [error, setError] = useState('');
  const load = useCallback(async () => { setLoading(true); setError(''); try { const result = await clinicService.prescriptions(); setRows(result.data.prescriptions || []); } catch (e) { setError(errorMessage(e)); } finally { setLoading(false); } }, []);
  useEffect(() => { load(); }, [load]);
  return <main className="space-y-5"><header className="card flex flex-wrap items-center justify-between gap-4 p-5"><div><p className="text-sm font-medium text-primary-700">Clinical records</p><h1 className="mt-1 text-2xl font-semibold">Prescriptions</h1><p className="mt-1 text-sm text-slate-500">Prescriptions linked to your consultations and assigned patients.</p></div><Button variant="secondary" icon={RefreshCw} disabled={loading} onClick={load}>Refresh</Button></header><ErrorMessage>{error ? `${error}. Use Refresh to retry.` : ''}</ErrorMessage>{loading ? <LoadingSpinner/> : rows.length ? <section className="card divide-y divide-slate-100">{rows.map((row) => <article className="p-5" key={row.id}><div className="flex items-start gap-3"><FileText className="mt-1 h-5 w-5 text-primary-700"/><div className="min-w-0 flex-1"><div className="flex flex-wrap justify-between gap-2"><h2 className="font-semibold">Prescription #{row.id} · Consultation #{row.consultationId}</h2><time className="text-sm text-slate-500">{new Date(row.createdAt).toLocaleString()}</time></div><p className="mt-1 text-xs text-slate-500">Patient #{row.patientId} · {row.status}</p><div className="mt-3 space-y-2">{row.medicines?.map((medicine, index) => <p className="text-sm" key={`${row.id}-${index}`}><strong>{medicine.medicineName}</strong> {medicine.strength} · {medicine.dosage} · {medicine.route} · {medicine.frequency} · {medicine.duration}{medicine.foodInstructions && medicine.foodInstructions !== 'any' ? ` · ${medicine.foodInstructions.replaceAll('_',' ')}` : ''}</p>)}</div>{row.notes && <p className="mt-2 text-sm text-slate-600">{row.notes}</p>}</div></div></article>)}</section> : <section className="card p-8 text-center text-sm text-slate-500">No prescriptions have been recorded for your consultations.</section>}</main>;
}
