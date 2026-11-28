// import { useCallback, useEffect, useMemo, useState } from 'react';
// import { useSearchParams } from 'react-router-dom';
// import { Eye, Search } from 'lucide-react';
// import Button from '../../components/common/Button';
// import ErrorMessage from '../../components/common/ErrorMessage';
// import LoadingSpinner from '../../components/common/LoadingSpinner';
// import SuccessMessage from '../../components/common/SuccessMessage';
// import { clinicService } from '../../services/clinicService';
// import { errorMessage } from '../../services/api';
import { sanitizeMobileInput } from '../../utils/validators';

// const titleByMode = {
//   requests: 'Clinic Requests', all: 'All Clinics', approved: 'Approved Clinics', rejected: 'Rejected Clinics', suspended: 'Suspended Clinics',
// };
// const date = (value) => value ? new Date(value).toLocaleDateString() : '—';
// const statusClass = (status) => ({
//   pending: 'bg-amber-50 text-amber-800', approved: 'bg-emerald-50 text-emerald-800',
//   rejected: 'bg-red-50 text-red-800', suspended: 'bg-orange-50 text-orange-800',
// }[status] || 'bg-slate-100 text-slate-700');

// function Field({ label, children }) {
//   return <div><dt className="text-xs font-medium uppercase tracking-wide text-slate-500">{label}</dt><dd className="mt-1 text-sm text-slate-900">{children || '—'}</dd></div>;
// }

// export default function SuperAdminClinics({ mode = 'all' }) {
//   const [searchParams, setSearchParams] = useSearchParams();
//   const [search, setSearch] = useState(searchParams.get('search') || '');
//   const [status, setStatus] = useState(mode === 'requests' ? (searchParams.get('status') || 'pending') : mode);
//   const [page, setPage] = useState(Number(searchParams.get('page')) || 1);
//   const [items, setItems] = useState([]);
//   const [pagination, setPagination] = useState({ page: 1, totalPages: 1, total: 0 });
//   const [loading, setLoading] = useState(true);
//   const [error, setError] = useState('');
//   const [notice, setNotice] = useState('');
//   const [selected, setSelected] = useState(null);
//   const [details, setDetails] = useState(null);
//   const [detailLoading, setDetailLoading] = useState(false);
//   const [busy, setBusy] = useState(false);
//   const [reasonModal, setReasonModal] = useState(null);
//   const [reason, setReason] = useState('');

//   const listParams = useMemo(() => ({ page, limit: 20, search, status }), [page, search, status]);
//   const load = useCallback(async () => {
//     setLoading(true);
//     try {
//       const response = mode === 'requests'
//         ? await clinicService.clinicRequests(listParams)
//         : await clinicService.adminClinics({ ...listParams, status: mode === 'all' ? status : mode });
//       const key = mode === 'requests' ? 'requests' : 'clinics';
//       setItems(response.data[key] || []);
//       setPagination(response.data.pagination || { page: 1, totalPages: 1, total: 0 });
//       setError('');
//     } catch (err) { setError(errorMessage(err)); }
//     finally { setLoading(false); }
//   }, [mode, listParams, status]);

//   useEffect(() => { load(); }, [load]);

//   useEffect(() => {
//     const requestId = searchParams.get('request');
//     if (mode !== 'requests' || !requestId) return;
//     setSelected({ requestId: Number(requestId) });
//   }, [mode, searchParams]);

//   useEffect(() => {
//     if (!selected) { setDetails(null); return; }
//     let active = true;
//     setDetailLoading(true);
//     const request = selected.requestId
//       ? clinicService.clinicRequest(selected.requestId)
//       : clinicService.adminClinic(selected.id);
//     request.then((res) => { if (active) setDetails(res.data); })
//       .catch((err) => { if (active) setError(errorMessage(err)); })
//       .finally(() => { if (active) setDetailLoading(false); });
//     return () => { active = false; };
//   }, [selected]);

//   const closeDetails = () => {
//     setSelected(null);
//     if (searchParams.has('request')) {
//       const next = new URLSearchParams(searchParams);
//       next.delete('request');
//       setSearchParams(next, { replace: true });
//     }
//   };

//   const refreshAfterAction = async (message) => {
//     setNotice(message);
//     setError('');
//     setReasonModal(null);
//     setReason('');
//     closeDetails();
//     window.dispatchEvent(new Event('clinic-requests:updated'));
//     await load();
//   };

//   const approve = async (clinic) => {
//     if (!window.confirm(`Approve ${clinic.name}? Its clinic administrator will be activated.`)) return;
//     setBusy(true);
//     try {
//       await clinicService.approveClinicRequest(clinic.approvalRequest?.id || clinic.requestId);
//       await refreshAfterAction(`${clinic.name} was approved.`);
//     } catch (err) { setError(errorMessage(err)); }
//     finally { setBusy(false); }
//   };

//   const submitReason = async () => {
//     if (reason.trim().length < 5) { setError('Enter a reason of at least 5 characters.'); return; }
//     setBusy(true);
//     try {
//       if (reasonModal?.type === 'reject') {
//         await clinicService.rejectClinicRequest(reasonModal.clinic.approvalRequest?.id || reasonModal.clinic.requestId, reason.trim());
//         await refreshAfterAction(`${reasonModal.clinic.name} was rejected.`);
//       } else {
//         await clinicService.suspendClinic(reasonModal.clinic.id, reason.trim());
//         await refreshAfterAction(`${reasonModal.clinic.name} was suspended.`);
//       }
//     } catch (err) { setError(errorMessage(err)); }
//     finally { setBusy(false); }
//   };

//   const reactivate = async (clinic) => {
//     if (!window.confirm(`Reactivate ${clinic.name}?`)) return;
//     setBusy(true);
//     try {
//       await clinicService.reactivateClinic(clinic.id);
//       await refreshAfterAction(`${clinic.name} was reactivated.`);
//     } catch (err) { setError(errorMessage(err)); }
//     finally { setBusy(false); }
//   };

//   const setPageValue = (next) => {
//     setPage(next);
//     const params = new URLSearchParams(searchParams);
//     params.set('page', String(next));
//     setSearchParams(params, { replace: true });
//   };

//   const clinic = details?.clinic;
//   const showReviewActions = mode === 'requests' && clinic?.approvalRequest?.status === 'pending';

//   return (
//     <div className="space-y-5">
//       <div><h1 className="text-2xl font-semibold text-slate-900">{titleByMode[mode]}</h1><p className="mt-1 text-sm text-slate-500">{pagination.total} record{pagination.total === 1 ? '' : 's'}</p></div>
//       <ErrorMessage>{error}</ErrorMessage><SuccessMessage>{notice}</SuccessMessage>
//       <div className="card flex flex-wrap items-end gap-3 p-4">
//         <form className="flex min-w-[16rem] flex-1 gap-2" onSubmit={(e) => { e.preventDefault(); setPageValue(1); load(); }}>
//           <label className="sr-only" htmlFor="clinic-search">Search clinic name or email</label>
//           <input id="clinic-search" className="field" placeholder="Search clinic name or email" value={search} onChange={(e) => setSearch(e.target.value)} />
//           <Button type="submit" icon={Search}>Search</Button>
//         </form>
//         {(mode === 'requests' || mode === 'all') && (
//           <label className="text-sm text-slate-600">Status
//             <select className="field mt-1 min-w-40" value={status} onChange={(e) => { setStatus(e.target.value); setPageValue(1); }}>
//               {mode === 'requests' ? <><option value="pending">Pending</option><option value="approved">Approved</option><option value="rejected">Rejected</option><option value="all">All requests</option></> : <><option value="all">All</option><option value="pending">Pending</option><option value="approved">Approved</option><option value="rejected">Rejected</option><option value="suspended">Suspended</option></>}
//             </select>
//           </label>
//         )}
//       </div>
//       <div className="card overflow-x-auto">
//         {loading ? <LoadingSpinner /> : items.length === 0 ? <p className="p-10 text-center text-sm text-slate-500">No clinics found for this view.</p> : (
//           <table className="min-w-full divide-y divide-slate-100">
//             <thead className="bg-slate-50"><tr><th className="th">Clinic</th><th className="th">Email / mobile</th><th className="th">Administrator</th><th className="th">Registered</th><th className="th">Status</th><th className="th">Actions</th></tr></thead>
//             <tbody className="divide-y divide-slate-100">
//               {items.map((item) => {
//                 const itemStatus = mode === 'requests' ? item.approvalRequest?.status : item.status;
//                 return <tr key={item.id}>
//                   <td className="td"><div className="font-medium text-slate-900">{item.name}</div><div className="text-xs text-slate-500">{[item.city, item.state].filter(Boolean).join(', ') || item.slug}</div></td>
//                   <td className="td">{item.email || '—'}<div className="text-xs text-slate-500">{item.mobile || '—'}</div></td>
//                   <td className="td">{item.owner?.name || '—'}<div className="text-xs text-slate-500">{item.owner?.email || ''}</div></td>
//                   <td className="td">{date(item.createdAt)}</td>
//                   <td className="td"><span className={`rounded-full px-2.5 py-1 text-xs font-medium capitalize ${statusClass(itemStatus)}`}>{itemStatus}</span></td>
//                   <td className="td"><div className="flex flex-wrap gap-2">
//                     <Button size="sm" variant="secondary" icon={Eye} onClick={() => setSelected(item)}>View details</Button>
//                     {mode === 'requests' && item.approvalRequest?.status === 'pending' && <Button size="sm" disabled={busy} onClick={() => approve(item)}>Approve</Button>}
//                     {mode === 'requests' && item.approvalRequest?.status === 'pending' && <Button size="sm" variant="danger" disabled={busy} onClick={() => { setReasonModal({ type: 'reject', clinic: item }); setReason(''); }}>Reject</Button>}
//                     {item.status === 'approved' && <Button size="sm" variant="secondary" disabled={busy} onClick={() => { setReasonModal({ type: 'suspend', clinic: item }); setReason(''); }}>Suspend</Button>}
//                     {item.status === 'suspended' && <Button size="sm" disabled={busy} onClick={() => reactivate(item)}>Reactivate</Button>}
//                   </div></td>
//                 </tr>;
//               })}
//             </tbody>
//           </table>
//         )}
//         {!loading && pagination.totalPages > 1 && <div className="flex items-center justify-between border-t border-slate-100 px-4 py-3 text-sm"><span>Page {pagination.page} of {pagination.totalPages}</span><div className="flex gap-2"><Button size="sm" variant="secondary" disabled={pagination.page <= 1} onClick={() => setPageValue(pagination.page - 1)}>Previous</Button><Button size="sm" variant="secondary" disabled={pagination.page >= pagination.totalPages} onClick={() => setPageValue(pagination.page + 1)}>Next</Button></div></div>}
//       </div>

//       {selected && <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4" role="presentation" onMouseDown={(e) => { if (e.target === e.currentTarget) closeDetails(); }}>
//         <section className="max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-2xl bg-white shadow-2xl" role="dialog" aria-modal="true" aria-labelledby="clinic-detail-title">
//           <header className="flex items-start justify-between border-b border-slate-100 p-5"><div><h2 id="clinic-detail-title" className="text-xl font-semibold text-slate-900">{clinic?.name || 'Clinic details'}</h2><p className="mt-1 text-sm text-slate-500">Registration and review details</p></div><button className="rounded-lg px-2 py-1 text-slate-500 hover:bg-slate-100" onClick={closeDetails} aria-label="Close details">Close</button></header>
//           {detailLoading ? <div className="p-8"><LoadingSpinner /></div> : clinic && <>
//             <div className="grid gap-6 p-5 sm:grid-cols-2">
//               <section><h3 className="mb-3 font-semibold text-slate-900">Clinic information</h3><dl className="space-y-3">
//                 <Field label="Clinic name">{clinic.name}</Field><Field label="Speciality">{clinic.speciality}</Field><Field label="Clinic email">{clinic.email}</Field><Field label="Clinic mobile">{clinic.mobile}</Field><Field label="Address">{clinic.address}</Field><Field label="City">{clinic.city}</Field><Field label="State">{clinic.state}</Field><Field label="Country">{clinic.country}</Field><Field label="Postal code">{clinic.postalCode}</Field><Field label="Registration number">{clinic.registrationNumber}</Field><Field label="Website">{clinic.website}</Field><Field label="Number of doctors">{clinic.doctorCount}</Field><Field label="Number of staff">{clinic.staffCount}</Field><Field label="Description">{clinic.description}</Field><Field label="Registration date">{date(clinic.createdAt)}</Field>
//               </dl></section>
//               <section><h3 className="mb-3 font-semibold text-slate-900">Administrator</h3><dl className="space-y-3"><Field label="Name">{clinic.owner?.name}</Field><Field label="Email">{clinic.owner?.email}</Field><Field label="Mobile">{clinic.owner?.mobile}</Field><Field label="Account status">{clinic.owner?.status}</Field><Field label="Approval status">{clinic.status}</Field><Field label="Review status">{clinic.approvalRequest?.status}</Field><Field label="Reviewed at">{date(clinic.approvalRequest?.reviewedAt)}</Field><Field label="Reviewed by">{clinic.approvalRequest?.reviewedBy?.name}</Field><Field label="Rejection reason">{clinic.approvalRequest?.rejectionReason}</Field><Field label="Suspension reason">{clinic.suspensionReason}</Field></dl></section>
//               {details?.reviewHistory?.length > 0 && <section className="sm:col-span-2"><h3 className="mb-3 font-semibold text-slate-900">Review history</h3><ul className="space-y-2">{details.reviewHistory.map((entry, i) => <li className="rounded-lg bg-slate-50 p-3 text-sm" key={`${entry.action}-${i}`}><span className="font-medium">{entry.action.replaceAll('.', ' ')}</span> · {date(entry.createdAt)} · {entry.actor?.name || 'System'}{entry.metadata?.reason && <p className="mt-1 text-slate-600">{entry.metadata.reason}</p>}</li>)}</ul></section>}
//             </div>
//             <footer className="flex flex-wrap justify-end gap-2 border-t border-slate-100 p-5"><Button variant="secondary" onClick={closeDetails}>Close</Button>{showReviewActions && <><Button disabled={busy} onClick={() => approve(clinic)}>Approve clinic</Button><Button variant="danger" disabled={busy} onClick={() => { setReasonModal({ type: 'reject', clinic }); setReason(''); }}>Reject request</Button></>}</footer>
//           </>}
//         </section>
//       </div>}

//       {reasonModal && <div className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-950/50 p-4"><section className="w-full max-w-lg rounded-2xl bg-white p-5 shadow-2xl" role="dialog" aria-modal="true" aria-labelledby="reason-title"><h2 id="reason-title" className="text-lg font-semibold text-slate-900">{reasonModal.type === 'reject' ? 'Reject clinic request' : 'Suspend clinic'}</h2><p className="mt-1 text-sm text-slate-600">{reasonModal.clinic.name}</p><label className="mt-4 block text-sm font-medium text-slate-700">Reason<textarea className="field mt-1 min-h-28 w-full" value={reason} onChange={(e) => setReason(e.target.value)} maxLength={2000} placeholder="Enter a reason (at least 5 characters)" /></label>{error && <p className="mt-2 text-sm text-red-700" role="alert">{error}</p>}<div className="mt-4 flex justify-end gap-2"><Button variant="secondary" disabled={busy} onClick={() => { setReasonModal(null); setError(''); }}>Cancel</Button><Button variant="danger" loading={busy} onClick={submitReason}>{reasonModal.type === 'reject' ? 'Confirm rejection' : 'Confirm suspension'}</Button></div></section></div>}
//     </div>
//   );
// }



import { useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Edit3, Eye, Plus, Search } from 'lucide-react';

import Button from '../../components/common/Button';
import ErrorMessage from '../../components/common/ErrorMessage';
import LoadingSpinner from '../../components/common/LoadingSpinner';
import SuccessMessage from '../../components/common/SuccessMessage';
import { clinicService } from '../../services/clinicService';
import { errorMessage } from '../../services/api';
const titleByMode = {
  requests: 'Clinic Applications',
  all: 'All Clinics',
  approved: 'Approved Clinics',
  rejected: 'Rejected Clinics',
  suspended: 'Suspended Clinics',
};

const date = (value) =>
  value ? new Date(value).toLocaleDateString() : '—';

const statusClass = (status) => ({
  pending: 'bg-amber-50 text-amber-800',
  approved: 'bg-emerald-50 text-emerald-800',
  rejected: 'bg-red-50 text-red-800',
  suspended: 'bg-orange-50 text-orange-800',
}[status] || 'bg-slate-100 text-slate-700');

function Field({ label, children }) {
  return (
    <div>
      <dt className="text-xs font-medium uppercase tracking-wide text-slate-500">
        {label}
      </dt>
      <dd className="mt-1 break-words text-sm text-slate-900">
        {children || '—'}
      </dd>
    </div>
  );
}

export default function SuperAdminClinics({ mode = 'all' }) {
  const [searchParams, setSearchParams] = useSearchParams();

  const [search, setSearch] = useState(
    searchParams.get('search') || ''
  );

  const [status, setStatus] = useState(
    mode === 'requests'
      ? searchParams.get('status') || 'pending'
      : mode
  );

  const [page, setPage] = useState(
    Number(searchParams.get('page')) || 1
  );

  const [items, setItems] = useState([]);

  const [pagination, setPagination] = useState({
    page: 1,
    totalPages: 1,
    total: 0,
  });

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const [selected, setSelected] = useState(null);
  const [details, setDetails] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);

  const [busy, setBusy] = useState(false);
  const [reasonModal, setReasonModal] = useState(null);
  const [reason, setReason] = useState('');
  const [editingClinic, setEditingClinic] = useState(false);
  const [clinicForm, setClinicForm] = useState({});
  const [createOpen, setCreateOpen] = useState(false);
  const [createBusy, setCreateBusy] = useState(false);
  const [createCategories, setCreateCategories] = useState([]);
  const [createForm, setCreateForm] = useState({ clinic: { name: '', email: '', mobile: '', address: '', postalCode: '', city: '', state: '', country: '', description: '' }, owner: { name: '', email: '', mobile: '' }, specialityIds: [] });

  const listParams = useMemo(
    () => ({
      page,
      limit: 20,
      search,
      status,
    }),
    [page, search, status]
  );

  // Load application history or clinic records.
  const load = useCallback(async () => {
    setLoading(true);

    try {
      let response;
      let key;

      if (mode === 'requests' && status !== 'suspended') {
        response = await clinicService.clinicRequests(listParams);
        key = 'requests';
      } else {
        const clinicStatus =
          mode === 'requests'
            ? 'suspended'
            : mode === 'all'
              ? status
              : mode;

        response = await clinicService.adminClinics({
          ...listParams,
          status: clinicStatus,
        });

        key = 'clinics';
      }

      setItems(response.data[key] || []);

      setPagination(
        response.data.pagination || {
          page: 1,
          totalPages: 1,
          total: 0,
        }
      );

      setError('');
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [mode, listParams, status]);

  useEffect(() => {
    load();
  }, [load]);

  // Update status dropdown and URL.
  const handleStatusChange = (value) => {
    setStatus(value);
    setPage(1);
    setSelected(null);

    const params = new URLSearchParams(searchParams);

    params.set('status', value);
    params.set('page', '1');
    params.delete('request');

    setSearchParams(params, { replace: true });
  };

  // Search.
  const handleSearch = (e) => {
    e.preventDefault();

    setPage(1);

    const params = new URLSearchParams(searchParams);

    params.set('page', '1');

    if (search.trim()) {
      params.set('search', search.trim());
    } else {
      params.delete('search');
    }

    setSearchParams(params, { replace: true });
  };

  const setPageValue = (nextPage) => {
    setPage(nextPage);

    const params = new URLSearchParams(searchParams);
    params.set('page', String(nextPage));

    setSearchParams(params, { replace: true });
  };

  // Open request details from URL.
  useEffect(() => {
    const requestId = searchParams.get('request');

    if (mode !== 'requests' || !requestId) return;

    setSelected({
      requestId: Number(requestId),
    });
  }, [mode, searchParams]);

  // Load selected clinic details.
  useEffect(() => {
    if (!selected) {
      setDetails(null);
      return;
    }

    let active = true;

    setDetailLoading(true);
    setDetails(null);

    const request = selected.requestId
      ? clinicService.clinicRequest(selected.requestId)
      : clinicService.adminClinic(selected.id);

    request
      .then((res) => {
        if (active) setDetails(res.data);
      })
      .catch((err) => {
        if (active) setError(errorMessage(err));
      })
      .finally(() => {
        if (active) setDetailLoading(false);
      });

    return () => {
      active = false;
    };
  }, [selected]);

  const openDetails = (item) => {
    setSelected({
      ...item,
      requestId:
        item.approvalRequest?.id ||
        item.requestId ||
        null,
    });
  };

  const closeDetails = () => {
    setSelected(null);

    if (searchParams.has('request')) {
      const next = new URLSearchParams(searchParams);
      next.delete('request');

      setSearchParams(next, { replace: true });
    }
  };

  const refreshAfterAction = async (message) => {
    setNotice(message);
    setError('');
    setReasonModal(null);
    setReason('');

    closeDetails();

    window.dispatchEvent(
      new Event('clinic-requests:updated')
    );

    await load();
  };

  // Approve application.
  const approve = async (clinic) => {
    const requestId =
      clinic.approvalRequest?.id ||
      clinic.requestId;

    if (!requestId) {
      setError('Application request ID is missing.');
      return;
    }

    if (
      !window.confirm(
        `Approve ${clinic.name}? Its clinic administrator will be activated.`
      )
    ) return;

    setBusy(true);

    try {
      await clinicService.approveClinicRequest(requestId);

      await refreshAfterAction(
        `${clinic.name} was approved.`
      );
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  // Reject application or suspend clinic.
  const submitReason = async () => {
    if (reason.trim().length < 5) {
      setError('Enter a reason of at least 5 characters.');
      return;
    }

    setBusy(true);

    try {
      if (reasonModal?.type === 'reject') {
        const requestId =
          reasonModal.clinic.approvalRequest?.id ||
          reasonModal.clinic.requestId;

        if (!requestId) {
          throw new Error('Application request ID is missing.');
        }

        await clinicService.rejectClinicRequest(
          requestId,
          reason.trim()
        );

        await refreshAfterAction(
          `${reasonModal.clinic.name} was rejected.`
        );
      } else {
        await clinicService.suspendClinic(
          reasonModal.clinic.id,
          reason.trim()
        );

        await refreshAfterAction(
          `${reasonModal.clinic.name} was suspended.`
        );
      }
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  // Reactivate suspended clinic.
  const reactivate = async (clinic) => {
    if (!window.confirm(`Reactivate ${clinic.name}?`)) return;

    setBusy(true);

    try {
      await clinicService.reactivateClinic(clinic.id);

      await refreshAfterAction(
        `${clinic.name} was reactivated.`
      );
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const clinic = details?.clinic;

  const showReviewActions =
    mode === 'requests' &&
    clinic?.approvalRequest?.status === 'pending';

  const beginClinicEdit = () => {
    const fields = ['name', 'email', 'mobile', 'address', 'postalCode', 'city', 'state', 'country', 'registrationNumber', 'website', 'description'];
    setClinicForm(Object.fromEntries(fields.map((key) => [key, clinic?.[key] || ''])));
    setEditingClinic(true);
  };

  const saveClinicEdit = async (event) => {
    event.preventDefault();
    setBusy(true); setError('');
    try {
      const response = await clinicService.updateAdminClinic(clinic.id, { ...clinicForm, email: clinicForm.email.trim() || null, mobile: clinicForm.mobile.trim() || null, website: clinicForm.website.trim() || null });
      setDetails(response.data); setEditingClinic(false);
      setNotice(`${response.data.clinic.name} updated.`);
      await load();
    } catch (err) { setError(errorMessage(err)); }
    finally { setBusy(false); }
  };

  const openCreate = async () => {
    setError(''); setNotice(''); setCreateBusy(true);
    try {
      const response = await clinicService.publicSpecialities();
      setCreateCategories(response.data || []);
      setCreateForm({ clinic: { name: '', email: '', mobile: '', address: '', postalCode: '', city: '', state: '', country: '', description: '' }, owner: { name: '', email: '', mobile: '' }, specialityIds: [] });
      setCreateOpen(true);
    } catch (err) { setError(errorMessage(err)); }
    finally { setCreateBusy(false); }
  };

  const submitCreate = async (event) => {
    event.preventDefault(); setCreateBusy(true); setError('');
    const payload = {
      ...createForm,
      clinic: Object.fromEntries(Object.entries(createForm.clinic).map(([key, value]) => [key, value.trim() || null])),
      owner: Object.fromEntries(Object.entries(createForm.owner).map(([key, value]) => [key, value.trim() || null])),
    };
    try {
      const response = await clinicService.createAdminClinic(payload);
      setCreateOpen(false);
      setNotice(response.data.invitation?.delivered ? 'Clinic created. The owner invitation was sent.' : 'Clinic created. Invitation delivery is not configured; check backend notification settings.');
      setStatus('pending'); setPage(1); await load();
    } catch (err) { setError(errorMessage(err)); }
    finally { setCreateBusy(false); }
  };

  const isRequestPage = mode === 'requests';

  return (
    // Full available width after sidebar; no centered max-width container.
    <div className="box-border w-full min-w-0 max-w-none space-y-5 py-5">

      {/* Heading */}
      <div>
        <h1 className="text-2xl font-semibold text-slate-900">
          {titleByMode[mode]}
        </h1>

        <p className="mt-1 text-sm text-slate-500">
          {pagination.total} record
          {pagination.total === 1 ? '' : 's'}
        </p>
        {mode === 'all' && <Button className="mt-3" icon={Plus} loading={createBusy} onClick={openCreate}>Add clinic</Button>}
      </div>

      <ErrorMessage>{error}</ErrorMessage>
      <SuccessMessage>{notice}</SuccessMessage>

      {/* Search and status dropdown */}
      <div className="card flex w-full min-w-0 flex-wrap items-end gap-3 p-4">

        <form
          className="flex min-w-[16rem] flex-1 gap-2"
          onSubmit={handleSearch}
        >
          <label
            className="sr-only"
            htmlFor="clinic-search"
          >
            Search clinic name or email
          </label>

          <input
            id="clinic-search"
            className="field min-w-0 flex-1"
            placeholder="Search clinic name or email"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />

          <Button type="submit" icon={Search}>
            Search
          </Button>
        </form>

        {(mode === 'requests' || mode === 'all') && (
          <label className="text-sm text-slate-600">
            Status

            <select
              className="field mt-1 min-w-40"
              value={status}
              onChange={(e) =>
                handleStatusChange(e.target.value)
              }
            >
              {mode === 'requests' ? (
                <>
                  <option value="pending">Pending</option>
                  <option value="approved">Approved</option>
                  <option value="rejected">Rejected</option>
                  <option value="suspended">Suspended</option>
                  <option value="all">All requests</option>
                </>
              ) : (
                <>
                  <option value="all">All</option>
                  <option value="pending">Pending</option>
                  <option value="approved">Approved</option>
                  <option value="rejected">Rejected</option>
                  <option value="suspended">Suspended</option>
                </>
              )}
            </select>
          </label>
        )}
      </div>

      {/* Clinic table fills available width */}
      <div className="card w-full min-w-0 overflow-x-auto">
        {loading ? (
          <LoadingSpinner />
        ) : items.length === 0 ? (
          <p className="p-10 text-center text-sm text-slate-500">
            No clinics found for this status.
          </p>
        ) : (
          <table className="w-full min-w-[1250px] divide-y divide-slate-100">
            <thead className="bg-slate-50">
              <tr>
                <th className="th">Clinic</th>
                <th className="th">Email / mobile</th>
                <th className="th">Administrator</th>
                <th className="th">Specialities</th>
                <th className="th">Branches</th>
                <th className="th">Doctors</th>
                <th className="th">Staff</th>
                <th className="th">Patients</th>
                <th className="th">Registered</th>
                <th className="th">Status</th>
                <th className="th">Actions</th>
              </tr>
            </thead>

            <tbody className="divide-y divide-slate-100">
              {items.map((item) => {
                const itemStatus =
                  isRequestPage && status !== 'suspended'
                    ? item.approvalRequest?.status
                    : item.status;

                return (
                  <tr key={item.id}>
                    <td className="td">
                      <div className="font-medium text-slate-900">
                        {item.name}
                      </div>

                      <div className="text-xs text-slate-500">
                        {[item.city, item.state]
                          .filter(Boolean)
                          .join(', ') || item.slug}
                      </div>
                    </td>

                    <td className="td">
                      {item.email || '—'}

                      <div className="text-xs text-slate-500">
                        {item.mobile || '—'}
                      </div>
                    </td>

                    <td className="td">
                      {item.owner?.name || '—'}

                      <div className="text-xs text-slate-500">
                        {item.owner?.email || ''}
                      </div>
                    </td>

                    <td className="td max-w-56 whitespace-normal text-xs">{item.specialities?.join(', ') || item.speciality || '—'}</td>
                    <td className="td">{item.counts?.branches ?? 0}</td>
                    <td className="td">{item.counts?.doctors ?? 0}</td>
                    <td className="td">{item.counts?.staff ?? 0}</td>
                    <td className="td">{item.counts?.patients ?? 0}</td>

                    <td className="td">
                      {date(item.createdAt)}
                    </td>

                    <td className="td">
                      <span
                        className={`rounded-full px-2.5 py-1 text-xs font-medium capitalize ${statusClass(itemStatus)}`}
                      >
                        {itemStatus || 'Unknown'}
                      </span>
                    </td>

                    <td className="td">
                      <div className="flex min-w-max flex-nowrap items-center justify-end gap-2 whitespace-nowrap">
                        <button
                          type="button"
                          className="rounded-lg p-2 text-primary-700 hover:bg-primary-50"
                          title="View clinic details"
                          aria-label={`View details for ${item.name}`}
                          onClick={() => openDetails(item)}
                        >
                          <Eye className="h-4 w-4" />
                        </button>

                        {isRequestPage &&
                          itemStatus === 'pending' && (
                            <>
                              <Button
                                size="sm"
                                disabled={busy}
                                onClick={() => approve(item)}
                              >
                                Approve
                              </Button>

                              <Button
                                size="sm"
                                variant="danger"
                                disabled={busy}
                                onClick={() => {
                                  setReasonModal({
                                    type: 'reject',
                                    clinic: item,
                                  });
                                  setReason('');
                                }}
                              >
                                Reject
                              </Button>
                            </>
                          )}

                        {item.status === 'approved' && (
                          <Button
                            size="sm"
                            variant="secondary"
                            disabled={busy}
                            onClick={() => {
                              setReasonModal({
                                type: 'suspend',
                                clinic: item,
                              });
                              setReason('');
                            }}
                          >
                            Suspend
                          </Button>
                        )}

                        {item.status === 'suspended' && (
                          <Button
                            size="sm"
                            disabled={busy}
                            onClick={() => reactivate(item)}
                          >
                            Reactivate
                          </Button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}

        {/* Pagination */}
        {!loading && pagination.totalPages > 1 && (
          <div className="flex items-center justify-between border-t border-slate-100 px-4 py-3 text-sm">
            <span>
              Page {pagination.page} of {pagination.totalPages}
            </span>

            <div className="flex gap-2">
              <Button
                size="sm"
                variant="secondary"
                disabled={pagination.page <= 1}
                onClick={() =>
                  setPageValue(pagination.page - 1)
                }
              >
                Previous
              </Button>

              <Button
                size="sm"
                variant="secondary"
                disabled={
                  pagination.page >= pagination.totalPages
                }
                onClick={() =>
                  setPageValue(pagination.page + 1)
                }
              >
                Next
              </Button>
            </div>
          </div>
        )}
      </div>

      {createOpen && <div className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-950/50 p-4">
        <form onSubmit={submitCreate} className="max-h-[92vh] w-full max-w-3xl space-y-5 overflow-y-auto rounded-2xl bg-white p-5 shadow-2xl" role="dialog" aria-modal="true" aria-labelledby="create-clinic-title">
          <header className="flex items-start justify-between"><div><h2 id="create-clinic-title" className="text-xl font-semibold text-slate-900">Add clinic</h2><p className="mt-1 text-sm text-slate-500">Creates a pending clinic, main branch, owner account and secure setup invitation.</p></div><button type="button" onClick={() => setCreateOpen(false)} className="rounded-lg px-2 py-1 text-slate-500 hover:bg-slate-100">Close</button></header>
          <section><h3 className="mb-3 font-semibold text-slate-800">Clinic information</h3><div className="grid gap-3 sm:grid-cols-2">
            {['name', 'email', 'mobile', 'address', 'postalCode', 'city', 'state', 'country'].map((key) => <label key={key} className="text-sm font-medium capitalize text-slate-700">{key.replace(/[A-Z]/g, (letter) => ` ${letter.toLowerCase()}`)}<input required={key === 'name'} type={key === 'email' ? 'email' : 'text'} className="field mt-1" value={createForm.clinic[key] || ''} onChange={(e) => setCreateForm((old) => ({ ...old, clinic: { ...old.clinic, [key]: e.target.value } }))} /></label>)}
            <label className="text-sm font-medium text-slate-700 sm:col-span-2">Description<textarea className="field mt-1 min-h-20" maxLength={2000} value={createForm.clinic.description} onChange={(e) => setCreateForm((old) => ({ ...old, clinic: { ...old.clinic, description: e.target.value } }))} /></label>
          </div></section>
          <section><h3 className="mb-3 font-semibold text-slate-800">Clinic specialities</h3><div className="grid gap-2 sm:grid-cols-2">{createCategories.map((item) => <label key={item.id} className="flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-sm"><input type="checkbox" checked={createForm.specialityIds.includes(item.id)} onChange={(e) => setCreateForm((old) => ({ ...old, specialityIds: e.target.checked ? [...old.specialityIds, item.id] : old.specialityIds.filter((id) => id !== item.id) }))} />{item.name}</label>)}</div></section>
          <section><h3 className="mb-3 font-semibold text-slate-800">Owner account</h3><div className="grid gap-3 sm:grid-cols-2">
            <label className="text-sm font-medium text-slate-700">Owner name<input required className="field mt-1" value={createForm.owner.name} onChange={(e) => setCreateForm((old) => ({ ...old, owner: { ...old.owner, name: e.target.value } }))} /></label>
            <label className="text-sm font-medium text-slate-700">Owner email<input type="email" className="field mt-1" value={createForm.owner.email} onChange={(e) => setCreateForm((old) => ({ ...old, owner: { ...old.owner, email: e.target.value } }))} /></label>
            <label className="text-sm font-medium text-slate-700">Owner mobile<input className="field mt-1" type="tel" inputMode="numeric" maxLength={10} pattern="[0-9]{10}" value={createForm.owner.mobile} onChange={(e) => setCreateForm((old) => ({ ...old, owner: { ...old.owner, mobile: sanitizeMobileInput(e.target.value) } }))} /></label>
            <p className="self-end text-xs text-slate-500">At least one owner contact is required. They will set their password through the invitation.</p>
          </div></section>
          <footer className="flex justify-end gap-2 border-t border-slate-100 pt-4"><Button type="button" variant="secondary" disabled={createBusy} onClick={() => setCreateOpen(false)}>Cancel</Button><Button type="submit" loading={createBusy} disabled={!createForm.specialityIds.length || (!createForm.owner.email.trim() && !createForm.owner.mobile.trim())}>Create clinic and invite owner</Button></footer>
        </form>
      </div>}

      {/* Clinic details modal */}
      {selected && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4"
          role="presentation"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) closeDetails();
          }}
        >
          <section
            className="max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-2xl bg-white shadow-2xl"
            role="dialog"
            aria-modal="true"
            aria-labelledby="clinic-detail-title"
          >
            <header className="flex items-start justify-between border-b border-slate-100 p-5">
              <div>
                <h2
                  id="clinic-detail-title"
                  className="text-xl font-semibold text-slate-900"
                >
                  {clinic?.name || 'Clinic details'}
                </h2>

                <p className="mt-1 text-sm text-slate-500">
                  Registration and review details
                </p>
              </div>

              {clinic && !editingClinic && <Button variant="secondary" size="sm" icon={Edit3} onClick={beginClinicEdit}>Edit clinic</Button>}

              <button
                className="rounded-lg px-2 py-1 text-slate-500 hover:bg-slate-100"
                onClick={closeDetails}
                aria-label="Close details"
              >
                Close
              </button>
            </header>

            {detailLoading ? (
              <div className="p-8">
                <LoadingSpinner />
              </div>
            ) : clinic ? (
              <>
                {editingClinic ? <form className="grid gap-4 p-5 sm:grid-cols-2" onSubmit={saveClinicEdit}>
                  <h3 className="font-semibold text-slate-900 sm:col-span-2">Edit clinic information</h3>
                  {['name', 'email', 'mobile', 'address', 'postalCode', 'city', 'state', 'country', 'registrationNumber', 'website'].map((key) => <label key={key} className="text-sm font-medium capitalize text-slate-700">{key.replace(/[A-Z]/g, (letter) => ` ${letter.toLowerCase()}`)}<input className="field mt-1" value={clinicForm[key] || ''} onChange={(e) => setClinicForm((old) => ({ ...old, [key]: e.target.value }))} /></label>)}
                  <label className="text-sm font-medium text-slate-700 sm:col-span-2">Description<textarea className="field mt-1 min-h-24" value={clinicForm.description || ''} onChange={(e) => setClinicForm((old) => ({ ...old, description: e.target.value }))} /></label>
                  <div className="flex justify-end gap-2 sm:col-span-2"><Button variant="secondary" disabled={busy} onClick={() => setEditingClinic(false)}>Cancel</Button><Button type="submit" loading={busy}>Save clinic</Button></div>
                </form> : <div className="grid gap-6 p-5 sm:grid-cols-2">
                  <section>
                    <h3 className="mb-3 font-semibold text-slate-900">
                      Clinic information
                    </h3>

                    <dl className="space-y-3">
                      <Field label="Clinic name">{clinic.name}</Field>
                      <Field label="Speciality">{clinic.speciality}</Field>
                      <Field label="Additional specialities">{Array.isArray(clinic.additionalSpecialities) ? clinic.additionalSpecialities.join(', ') : ''}</Field>
                      {clinic.categories?.length > 0 && <Field label="Categories">{clinic.categories.map((category) => category.name).join(', ')}</Field>}
                      <Field label="Clinic email">{clinic.email}</Field>
                      <Field label="Clinic mobile">{clinic.mobile}</Field>
                      <Field label="Address">{clinic.address}</Field>
                      <Field label="City">{clinic.city}</Field>
                      <Field label="State">{clinic.state}</Field>
                      <Field label="Country">{clinic.country}</Field>
                      <Field label="Postal code">{clinic.postalCode}</Field>
                      <Field label="Registration number">{clinic.registrationNumber}</Field>
                      <Field label="Website">{clinic.website}</Field>
                      <Field label="Number of doctors">{clinic.doctorCount}</Field>
                      <Field label="Number of staff">{clinic.staffCount}</Field>
                      <Field label="Description">{clinic.description}</Field>
                      <Field label="Registration date">{date(clinic.createdAt)}</Field>
                      <Field label="Branches">{clinic.counts?.branches ?? 0}</Field>
                      <Field label="Doctors">{clinic.counts?.doctors ?? clinic.doctorCount ?? 0}</Field>
                      <Field label="Staff">{clinic.counts?.staff ?? clinic.staffCount ?? 0}</Field>
                      <Field label="Patients">{clinic.counts?.patients ?? 0}</Field>
                    </dl>
                  </section>

                  <section>
                    <h3 className="mb-3 font-semibold text-slate-900">
                      Administrator
                    </h3>

                    <dl className="space-y-3">
                      <Field label="Name">{clinic.owner?.name}</Field>
                      <Field label="Email">{clinic.owner?.email}</Field>
                      <Field label="Mobile">{clinic.owner?.mobile}</Field>
                      <Field label="Account status">{clinic.owner?.status}</Field>
                      <Field label="Approval status">{clinic.status}</Field>
                      <Field label="Review status">{clinic.approvalRequest?.status}</Field>
                      <Field label="Reviewed at">{date(clinic.approvalRequest?.reviewedAt)}</Field>
                      <Field label="Reviewed by">{clinic.approvalRequest?.reviewedBy?.name}</Field>
                      <Field label="Rejection reason">{clinic.approvalRequest?.rejectionReason}</Field>
                      <Field label="Suspension reason">{clinic.suspensionReason}</Field>
                    </dl>
                  </section>

                  {details?.reviewHistory?.length > 0 && (
                    <section className="sm:col-span-2">
                      <h3 className="mb-3 font-semibold text-slate-900">
                        Review history
                      </h3>

                      <ul className="space-y-2">
                        {details.reviewHistory.map((entry, i) => (
                          <li
                            className="rounded-lg bg-slate-50 p-3 text-sm"
                            key={`${entry.action}-${i}`}
                          >
                            <span className="font-medium">
                              {entry.action.replaceAll('.', ' ')}
                            </span>
                            {' · '}
                            {date(entry.createdAt)}
                            {' · '}
                            {entry.actor?.name || 'System'}

                            {entry.metadata?.reason && (
                              <p className="mt-1 text-slate-600">
                                {entry.metadata.reason}
                              </p>
                            )}
                          </li>
                        ))}
                      </ul>
                    </section>
                  )}
                </div>}

                <footer className="flex flex-wrap justify-end gap-2 border-t border-slate-100 p-5">
                  <Button
                    variant="secondary"
                    onClick={closeDetails}
                  >
                    Close
                  </Button>

                  {showReviewActions && (
                    <>
                      <Button
                        disabled={busy}
                        onClick={() => approve(clinic)}
                      >
                        Approve clinic
                      </Button>

                      <Button
                        variant="danger"
                        disabled={busy}
                        onClick={() => {
                          setReasonModal({
                            type: 'reject',
                            clinic,
                          });
                          setReason('');
                        }}
                      >
                        Reject request
                      </Button>
                    </>
                  )}
                </footer>
              </>
            ) : (
              <p className="p-8 text-center text-sm text-slate-500">
                Clinic details could not be loaded.
              </p>
            )}
          </section>
        </div>
      )}

      {/* Reject / Suspend modal */}
      {reasonModal && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-950/50 p-4">
          <section
            className="w-full max-w-lg rounded-2xl bg-white p-5 shadow-2xl"
            role="dialog"
            aria-modal="true"
            aria-labelledby="reason-title"
          >
            <h2
              id="reason-title"
              className="text-lg font-semibold text-slate-900"
            >
              {reasonModal.type === 'reject'
                ? 'Reject clinic request'
                : 'Suspend clinic'}
            </h2>

            <p className="mt-1 text-sm text-slate-600">
              {reasonModal.clinic.name}
            </p>

            <label className="mt-4 block text-sm font-medium text-slate-700">
              Reason

              <textarea
                className="field mt-1 min-h-28 w-full"
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                maxLength={2000}
                placeholder="Enter a reason (at least 5 characters)"
              />
            </label>

            {error && (
              <p className="mt-2 text-sm text-red-700" role="alert">
                {error}
              </p>
            )}

            <div className="mt-4 flex justify-end gap-2">
              <Button
                variant="secondary"
                disabled={busy}
                onClick={() => {
                  setReasonModal(null);
                  setError('');
                }}
              >
                Cancel
              </Button>

              <Button
                variant="danger"
                loading={busy}
                onClick={submitReason}
              >
                {reasonModal.type === 'reject'
                  ? 'Confirm rejection'
                  : 'Confirm suspension'}
              </Button>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}

