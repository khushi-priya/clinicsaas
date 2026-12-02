import { useCallback, useEffect, useState } from 'react';
import { Archive, Download, Eye, FilePlus2, Files, RefreshCw, RotateCcw, Search } from 'lucide-react';
import Button from '../../components/common/Button';
import ErrorMessage from '../../components/common/ErrorMessage';
import LoadingSpinner from '../../components/common/LoadingSpinner';
import SuccessMessage from '../../components/common/SuccessMessage';
import { usePermissions } from '../../hooks/usePermissions';
import { clinicService } from '../../services/clinicService';
import { errorMessage } from '../../services/api';

const categories = [['medical_history','Medical history'],['lab_report','Laboratory report'],['blood_test','Blood test'],['imaging','Imaging'],['xray','X-ray'],['mri','MRI'],['ct_scan','CT scan'],['ultrasound','Ultrasound'],['ecg','ECG'],['prescription','Prescription'],['consultation','Consultation'],['discharge_summary','Discharge summary'],['referral','Referral letter'],['consent','Consent form'],['insurance','Insurance'],['administrative','Administrative'],['external_record','External medical record'],['other','Other']];
const initialUpload = () => ({ patientId: '', branchId: '', category: 'other', documentTitle: '', description: '', documentDate: '', file: null });

export default function DocumentManagement() {
  const { can } = usePermissions();
  const [query, setQuery] = useState(''); const [search, setSearch] = useState(''); const [category, setCategory] = useState(''); const [status, setStatus] = useState(''); const [branchId, setBranchId] = useState('');
  const [page, setPage] = useState(1); const [data, setData] = useState({ items: [], pagination: { page: 1, limit: 25, total: 0, totalPages: 1 } });
  const [branches, setBranches] = useState([]); const [patients, setPatients] = useState([]); const [upload, setUpload] = useState(initialUpload());
  const [loading, setLoading] = useState(true); const [busy, setBusy] = useState(false); const [showUpload, setShowUpload] = useState(false); const [error, setError] = useState(''); const [notice, setNotice] = useState('');

  const load = useCallback(async () => {
    setLoading(true); setError('');
    try {
      const response = await clinicService.medicalDocuments({ page, limit: 25, ...(search ? { search } : {}), ...(category ? { category } : {}), ...(status ? { status } : {}), ...(branchId ? { branchId } : {}) });
      setData(response || { items: [], pagination: { page, limit: 25, total: 0, totalPages: 1 } });
    } catch (e) { setError(errorMessage(e)); setData((old) => ({ ...old, items: [] })); }
    finally { setLoading(false); }
  }, [page, search, category, status, branchId]);
  useEffect(() => { load(); }, [load]);
  useEffect(() => {
    let current = true;
    Promise.all([
      can('branches.view') ? clinicService.branches() : Promise.resolve({ branches: [] }),
      can('patients.view') ? clinicService.patients({ limit: 100 }) : Promise.resolve({ items: [] }),
    ]).then(([b, p]) => { if (current) { setBranches(b.branches || []); setPatients(p.items || []); } }).catch((e) => { if (current) setError(errorMessage(e)); });
    return () => { current = false; };
  }, [can]);

  const openFile = async (document, preview) => {
    try {
      const response = preview ? await clinicService.previewMedicalDocument(document.id) : await clinicService.downloadMedicalDocument(document.id);
      const url = URL.createObjectURL(response.data);
      if (preview) { window.open(url, '_blank', 'noopener,noreferrer'); window.setTimeout(() => URL.revokeObjectURL(url), 60000); }
      else { const anchor = window.document.createElement('a'); anchor.href = url; anchor.download = document.originalFilename; anchor.click(); URL.revokeObjectURL(url); }
    } catch (e) { setError(errorMessage(e)); }
  };
  const changeStatus = async (document, nextStatus) => {
    setBusy(true); setError(''); setNotice('');
    try { await clinicService.setMedicalDocumentStatus(document.id, nextStatus); setNotice(`Document ${nextStatus.replaceAll('_',' ')}.`); await load(); }
    catch (e) { setError(errorMessage(e)); }
    finally { setBusy(false); }
  };
  const submitUpload = async (event) => {
    event.preventDefault(); if (!upload.file || !upload.patientId || !upload.branchId) return;
    setBusy(true); setError(''); setNotice('');
    try {
      const body = new FormData(); body.append('document', upload.file); body.append('patientId', upload.patientId); body.append('branchId', upload.branchId); body.append('category', upload.category); body.append('documentTitle', upload.documentTitle || upload.file.name); body.append('description', upload.description); if (upload.documentDate) body.append('documentDate', upload.documentDate);
      await clinicService.uploadMedicalDocument(body); setUpload(initialUpload()); setShowUpload(false); setNotice('Document uploaded to private clinic storage.'); await load();
    } catch (e) { setError(errorMessage(e)); }
    finally { setBusy(false); }
  };
  const pagination = data.pagination || { page, total: data.items?.length || 0, totalPages: 1 };

  return <main className="space-y-5">
    <header className="card flex flex-wrap items-center justify-between gap-4 p-5 sm:p-6"><div><p className="text-sm font-medium text-primary-700">Clinical records</p><h1 className="mt-1 text-2xl font-semibold text-slate-900">Document Management</h1><p className="mt-1 text-sm text-slate-500">Search and manage private patient documents within your clinic and branch permissions.</p></div><div className="flex gap-2"><Button variant="secondary" icon={RefreshCw} disabled={loading} onClick={load}>Refresh</Button>{can('medical_records.documents.upload') && <Button icon={FilePlus2} onClick={() => setShowUpload((open) => !open)}>Upload document</Button>}</div></header>
    <ErrorMessage>{error}</ErrorMessage><SuccessMessage>{notice}</SuccessMessage>
    {showUpload && <form onSubmit={submitUpload} className="card grid gap-3 p-5 sm:grid-cols-2 xl:grid-cols-3"><h2 className="font-semibold sm:col-span-2 xl:col-span-3">Add a patient document</h2><label className="text-sm font-medium">Patient<select className="field mt-1" required value={upload.patientId} onChange={(e) => setUpload((old) => ({ ...old, patientId: e.target.value }))}><option value="">Select a patient</option>{patients.map((patient) => <option value={patient.id} key={patient.id}>{patient.firstName} {patient.lastName} ({patient.patientNumber})</option>)}</select></label><label className="text-sm font-medium">Branch<select className="field mt-1" required value={upload.branchId} onChange={(e) => setUpload((old) => ({ ...old, branchId: e.target.value }))}><option value="">Select a branch</option>{branches.map((branch) => <option value={branch.id} key={branch.id}>{branch.name}</option>)}</select></label><label className="text-sm font-medium">Category<select className="field mt-1" value={upload.category} onChange={(e) => setUpload((old) => ({ ...old, category: e.target.value }))}>{categories.map(([value,label]) => <option key={value} value={value}>{label}</option>)}</select></label><label className="text-sm font-medium">Document title<input className="field mt-1" maxLength={180} value={upload.documentTitle} onChange={(e) => setUpload((old) => ({ ...old, documentTitle: e.target.value }))} placeholder="Defaults to filename" /></label><label className="text-sm font-medium">Document date<input className="field mt-1" type="date" value={upload.documentDate} onChange={(e) => setUpload((old) => ({ ...old, documentDate: e.target.value }))} /></label><label className="text-sm font-medium">File (PDF, JPEG, PNG; max 10 MB)<input className="field mt-1" type="file" accept="application/pdf,image/jpeg,image/png" required onChange={(e) => setUpload((old) => ({ ...old, file: e.target.files?.[0] || null }))} /></label><label className="text-sm font-medium sm:col-span-2 xl:col-span-3">Description<textarea className="field mt-1 min-h-20" maxLength={1000} value={upload.description} onChange={(e) => setUpload((old) => ({ ...old, description: e.target.value }))} /></label><div className="flex justify-end gap-2 sm:col-span-2 xl:col-span-3"><Button type="button" variant="secondary" onClick={() => setShowUpload(false)}>Cancel</Button><Button type="submit" loading={busy} disabled={!upload.file}>Save document</Button></div></form>}
    <section className="card grid gap-3 p-4 sm:grid-cols-2 xl:grid-cols-4"><form className="relative" onSubmit={(e) => { e.preventDefault(); setPage(1); setSearch(query.trim()); }}><Search className="absolute left-3 top-3 h-4 w-4 text-slate-400"/><input className="field pl-9" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Patient or document title" aria-label="Search documents"/></form><select className="field" value={category} onChange={(e) => { setCategory(e.target.value); setPage(1); }}><option value="">All categories</option>{categories.map(([value,label]) => <option key={value} value={value}>{label}</option>)}</select><select className="field" value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }}><option value="">All active statuses</option>{[['uploaded','Uploaded'],['under_review','Under review'],['finalized','Finalized'],['released','Released to patient'],['archived','Archived']].map(([value,label]) => <option key={value} value={value}>{label}</option>)}</select>{can('branches.view') && <select className="field" value={branchId} onChange={(e) => { setBranchId(e.target.value); setPage(1); }}><option value="">All authorized branches</option>{branches.map((branch) => <option value={branch.id} key={branch.id}>{branch.name}</option>)}</select>}</section>
    <section className="card overflow-hidden"><header className="flex items-center justify-between gap-3 border-b border-slate-100 p-4"><div className="flex items-center gap-2"><Files className="h-5 w-5 text-primary-700"/><h2 className="font-semibold">Documents</h2></div><p className="text-sm text-slate-500">{pagination.total || 0} matching</p></header>{loading ? <LoadingSpinner label="Loading documents..."/> : data.items?.length ? <div className="overflow-x-auto"><table className="min-w-full text-left text-sm"><thead className="bg-slate-50 text-xs uppercase text-slate-500"><tr>{['Document','Patient','Category','Branch','Document date','Status','Actions'].map((label) => <th key={label} className="px-4 py-3">{label}</th>)}</tr></thead><tbody className="divide-y divide-slate-100">{data.items.map((document) => <tr key={document.id}><td className="px-4 py-3"><p className="font-medium">{document.documentTitle}</p><p className="mt-1 text-xs text-slate-500">{document.originalFilename} · {Math.max(1, Math.ceil(document.bytes / 1024))} KB</p></td><td className="px-4 py-3">{document.patient?.firstName} {document.patient?.lastName}<span className="block text-xs text-slate-500">{document.patient?.patientNumber}</span></td><td className="px-4 py-3 capitalize">{document.category.replaceAll('_',' ')}</td><td className="px-4 py-3">{document.branch?.name || '-'}</td><td className="px-4 py-3">{document.documentDate || '-'}</td><td className="px-4 py-3 capitalize">{document.status.replaceAll('_',' ')}</td><td className="px-4 py-3"><div className="flex flex-wrap gap-2"><Button size="sm" variant="secondary" icon={Eye} onClick={() => openFile(document,true)}>Preview</Button><Button size="sm" variant="secondary" icon={Download} onClick={() => openFile(document,false)}>Download</Button>{document.status === 'archived' && can('medical_records.documents.restore') && <Button size="sm" variant="secondary" icon={RotateCcw} disabled={busy} onClick={() => changeStatus(document,'uploaded')}>Restore</Button>}{document.status !== 'archived' && can('medical_records.documents.archive') && <Button size="sm" variant="secondary" icon={Archive} disabled={busy} onClick={() => changeStatus(document,'archived')}>Archive</Button>}{document.status === 'uploaded' && can('medical_records.documents.finalize') && <Button size="sm" variant="secondary" disabled={busy} onClick={() => changeStatus(document,'finalized')}>Finalize</Button>}{document.status === 'finalized' && can('medical_records.documents.release') && <Button size="sm" disabled={busy} onClick={() => changeStatus(document,'released')}>Release</Button>}{can('medical_records.documents.audit.view') && <Button size="sm" variant="secondary" disabled={busy} onClick={async () => { try { const result = await clinicService.medicalDocumentAudit(document.id); setNotice(`${result.length} audit event(s) recorded for this document.`); } catch (e) { setError(errorMessage(e)); } }}>Audit</Button>}</div></td></tr>)}</tbody></table><footer className="flex items-center justify-between border-t border-slate-100 p-4 text-sm"><span>Page {pagination.page} of {pagination.totalPages}</span><div className="flex gap-2"><Button size="sm" variant="secondary" disabled={page <= 1 || loading} onClick={() => setPage((n) => n - 1)}>Previous</Button><Button size="sm" variant="secondary" disabled={page >= pagination.totalPages || loading} onClick={() => setPage((n) => n + 1)}>Next</Button></div></footer></div> : <div className="p-10 text-center"><Files className="mx-auto h-8 w-8 text-slate-400"/><p className="mt-3 font-medium text-slate-700">No documents found</p><p className="mt-1 text-sm text-slate-500">Uploaded and released documents will appear here according to your access.</p></div>}</section>
  </main>;
}
