// import { useCallback, useEffect, useState } from 'react';
// import { Activity, Building2, Pencil, Plus, Search, Tags, Trash2 } from 'lucide-react';
// import Button from '../../components/common/Button';
// import ErrorMessage from '../../components/common/ErrorMessage';
// import LoadingSpinner from '../../components/common/LoadingSpinner';
// import SuccessMessage from '../../components/common/SuccessMessage';
// import { clinicService } from '../../services/clinicService';
// import { errorMessage } from '../../services/api';

// const emptyForm = { name: '', code: '', description: '', icon: '', status: 'active' };

// export default function ClinicCategories() {
//   const [items, setItems] = useState([]);
//   const [pagination, setPagination] = useState({ page: 1, totalPages: 1, total: 0 });
//   const [search, setSearch] = useState('');
//   const [status, setStatus] = useState('all');
//   const [page, setPage] = useState(1);
//   const [form, setForm] = useState(emptyForm);
//   const [editing, setEditing] = useState(null);
//   const [loading, setLoading] = useState(true);
//   const [saving, setSaving] = useState(false);
//   const [error, setError] = useState('');
//   const [success, setSuccess] = useState('');

//   const load = useCallback(async () => {
//     setLoading(true); setError('');
//     try {
//       const response = await clinicService.clinicCategories({ page, limit: 20, search: search.trim() || undefined, status });
//       setItems(response.data.items || []); setPagination(response.data.pagination || { page: 1, totalPages: 1, total: 0 });
//     } catch (e) { setError(errorMessage(e)); }
//     finally { setLoading(false); }
//   }, [page, search, status]);

//   useEffect(() => { load(); }, [load]);

//   const edit = (item) => {
//     setEditing(item.id);
//     setForm({ name: item.name, code: item.code, description: item.description || '', icon: item.icon || '', status: item.status });
//     setSuccess(''); setError('');
//   };
//   const reset = () => { setEditing(null); setForm(emptyForm); };
//   const submit = async (event) => {
//     event.preventDefault(); setSaving(true); setError(''); setSuccess('');
//     const body = { ...form, description: form.description.trim() || null, icon: form.icon.trim() || null };
//     try {
//       if (editing) await clinicService.updateClinicCategory(editing, body);
//       else await clinicService.createClinicCategory(body);
//       setSuccess(editing ? 'Category updated.' : 'Category created.'); reset(); await load();
//     } catch (e) { setError(errorMessage(e)); }
//     finally { setSaving(false); }
//   };
//   const toggle = async (item) => {
//     setError(''); setSuccess('');
//     try { await clinicService.setClinicCategoryStatus(item.id, item.status === 'active' ? 'inactive' : 'active'); setSuccess(`Category ${item.status === 'active' ? 'deactivated' : 'activated'}.`); await load(); }
//     catch (e) { setError(errorMessage(e)); }
//   };
//   const remove = async (item) => {
//     if (!window.confirm(`Delete “${item.name}”? This cannot be undone.`)) return;
//     setError(''); setSuccess('');
//     try { await clinicService.deleteClinicCategory(item.id); setSuccess('Category deleted.'); await load(); }
//     catch (e) { setError(errorMessage(e)); }
//   };

//   return <div className="space-y-6">
//     <header className="flex flex-wrap items-end justify-between gap-4">
//       <div><p className="text-sm font-semibold text-teal-700">Platform settings</p><h1 className="mt-1 text-2xl font-bold text-slate-900">Clinic categories</h1><p className="mt-1 text-sm text-slate-600">Manage the specialities clinics can select during registration and profile setup.</p></div>
//       <div className="rounded-2xl bg-teal-50 px-4 py-3 text-sm text-teal-900"><strong>{pagination.total}</strong> categories</div>
//     </header>
//     {error && <ErrorMessage message={error} />}{success && <SuccessMessage message={success} />}

//     <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
//       <h2 className="flex items-center gap-2 font-semibold text-slate-900"><Tags className="h-4 w-4 text-teal-700" />{editing ? 'Edit category' : 'Add category'}</h2>
//       <form onSubmit={submit} className="mt-4 grid gap-3 md:grid-cols-2">
//         <label className="text-sm font-medium text-slate-700">Name<input required minLength={2} maxLength={120} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 font-normal" placeholder="e.g. Cardiology" /></label>
//         <label className="text-sm font-medium text-slate-700">Code<input maxLength={140} value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value })} className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 font-normal" placeholder="Generated from name when blank" /></label>
//         <label className="text-sm font-medium text-slate-700 md:col-span-2">Description<textarea rows="2" maxLength={2000} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 font-normal" /></label>
//         <label className="text-sm font-medium text-slate-700">Icon name<input maxLength={80} value={form.icon} onChange={(e) => setForm({ ...form, icon: e.target.value })} className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 font-normal" placeholder="Optional Lucide icon name" /></label>
//         <label className="text-sm font-medium text-slate-700">Status<select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })} className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 font-normal"><option value="active">Active</option><option value="inactive">Inactive</option></select></label>
//         <div className="flex gap-2 md:col-span-2"><Button type="submit" disabled={saving}>{saving ? 'Saving…' : editing ? 'Save changes' : <><Plus className="mr-1 inline h-4 w-4" />Create category</>}</Button>{editing && <Button type="button" variant="secondary" onClick={reset}>Cancel</Button>}</div>
//       </form>
//     </section>

//     <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
//       <div className="flex flex-wrap gap-3 border-b border-slate-100 p-4">
//         <div className="relative min-w-[220px] flex-1"><Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" /><input value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} className="w-full rounded-xl border border-slate-300 py-2 pl-9 pr-3 text-sm" placeholder="Search categories" /></div>
//         <select value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }} className="rounded-xl border border-slate-300 px-3 py-2 text-sm"><option value="all">All statuses</option><option value="active">Active</option><option value="inactive">Inactive</option></select>
//       </div>
//       {loading ? <div className="p-10"><LoadingSpinner /></div> : items.length === 0 ? <div className="p-12 text-center"><Activity className="mx-auto h-8 w-8 text-slate-300" /><p className="mt-3 font-medium text-slate-700">No categories found</p><p className="mt-1 text-sm text-slate-500">Create a category or change the search filters.</p></div> : <div className="overflow-x-auto"><table className="w-full text-left text-sm"><thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500"><tr><th className="px-5 py-3">Category</th><th className="px-5 py-3">Code</th><th className="px-5 py-3">Clinics</th><th className="px-5 py-3">Status</th><th className="px-5 py-3 text-right">Actions</th></tr></thead><tbody className="divide-y divide-slate-100">{items.map((item) => <tr key={item.id}><td className="px-5 py-4"><p className="font-semibold text-slate-900">{item.name}</p>{item.description && <p className="mt-1 max-w-md text-xs text-slate-500">{item.description}</p>}</td><td className="px-5 py-4 font-mono text-xs text-slate-600">{item.code}</td><td className="px-5 py-4"><span className="inline-flex items-center gap-1 text-slate-700"><Building2 className="h-4 w-4 text-slate-400" />{item.clinicCount}</span></td><td className="px-5 py-4"><span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${item.status === 'active' ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-600'}`}>{item.status}</span></td><td className="px-5 py-4"><div className="flex justify-end gap-2"><button onClick={() => edit(item)} className="rounded-lg p-2 text-slate-600 hover:bg-slate-100" aria-label={`Edit ${item.name}`}><Pencil className="h-4 w-4" /></button><button onClick={() => toggle(item)} className="rounded-lg px-2 py-1 text-xs font-medium text-teal-700 hover:bg-teal-50">{item.status === 'active' ? 'Deactivate' : 'Activate'}</button><button onClick={() => remove(item)} disabled={item.clinicCount > 0} title={item.clinicCount ? 'In-use categories cannot be deleted. Deactivate instead.' : 'Delete category'} className="rounded-lg p-2 text-red-600 hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-30" aria-label={`Delete ${item.name}`}><Trash2 className="h-4 w-4" /></button></div></td></tr>)}</tbody></table></div>}
//       <div className="flex items-center justify-between border-t border-slate-100 px-5 py-3 text-sm text-slate-600"><span>Page {pagination.page} of {pagination.totalPages}</span><div className="flex gap-2"><Button variant="secondary" disabled={page <= 1 || loading} onClick={() => setPage((p) => p - 1)}>Previous</Button><Button variant="secondary" disabled={page >= pagination.totalPages || loading} onClick={() => setPage((p) => p + 1)}>Next</Button></div></div>
//     </section>
//   </div>;
// }



import { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  Building2,
  Pencil,
  Plus,
  Search,
  Tags,
  Trash2,
  X,
} from 'lucide-react';

import Button from '../../components/common/Button';
import ErrorMessage from '../../components/common/ErrorMessage';
import LoadingSpinner from '../../components/common/LoadingSpinner';
import SuccessMessage from '../../components/common/SuccessMessage';
import { clinicService } from '../../services/clinicService';
import { errorMessage } from '../../services/api';
import StatusToggle from '../../components/common/StatusToggle';

const emptyForm = {
  name: '',
  code: '',
  description: '',
  icon: '',
  status: 'active',
};

export default function ClinicCategories() {
  const [items, setItems] = useState([]);
  const [pagination, setPagination] = useState({
    page: 1,
    totalPages: 1,
    total: 0,
  });

  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('all');
  const [page, setPage] = useState(1);

  const [form, setForm] = useState(emptyForm);
  const [editing, setEditing] = useState(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');

    try {
      const response = await clinicService.clinicCategories({
        page,
        limit: 20,
        search: search.trim() || undefined,
        status,
      });

      setItems(response.data.items || []);
      setPagination(
        response.data.pagination || {
          page: 1,
          totalPages: 1,
          total: 0,
        }
      );
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setLoading(false);
    }
  }, [page, search, status]);

  useEffect(() => {
    load();
  }, [load]);

  // Open modal for creating a category
  const openCreateModal = () => {
    setEditing(null);
    setForm(emptyForm);
    setError('');
    setSuccess('');
    setModalOpen(true);
  };

  // Open modal for editing a category
  const openEditModal = (item) => {
    setEditing(item.id);

    setForm({
      name: item.name || '',
      code: item.code || '',
      description: item.description || '',
      icon: item.icon || '',
      status: item.status || 'active',
    });

    setError('');
    setSuccess('');
    setModalOpen(true);
  };

  // Close and reset modal
  const closeModal = () => {
    if (saving) return;

    setModalOpen(false);
    setEditing(null);
    setForm(emptyForm);
    setError('');
  };

  // Create or update category
  const submit = async (event) => {
    event.preventDefault();

    setSaving(true);
    setError('');
    setSuccess('');

    const body = {
      ...form,
      name: form.name.trim(),
      code: form.code.trim(),
      description: form.description.trim() || null,
      icon: form.icon.trim() || null,
    };

    try {
      if (editing) {
        await clinicService.updateClinicCategory(editing, body);
        setSuccess('Category updated successfully.');
      } else {
        await clinicService.createClinicCategory(body);
        setSuccess('Category created successfully.');
      }

      setModalOpen(false);
      setEditing(null);
      setForm(emptyForm);

      await load();
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setSaving(false);
    }
  };

  // Activate / deactivate
  const toggle = async (item) => {
    setError('');
    setSuccess('');

    try {
      await clinicService.setClinicCategoryStatus(
        item.id,
        item.status === 'active' ? 'inactive' : 'active'
      );

      setSuccess(
        `Category ${
          item.status === 'active' ? 'deactivated' : 'activated'
        } successfully.`
      );

      await load();
    } catch (e) {
      setError(errorMessage(e));
    }
  };

  // Delete category
  const remove = async (item) => {
    if (
      !window.confirm(
        `Delete "${item.name}"? This action cannot be undone.`
      )
    ) {
      return;
    }

    setError('');
    setSuccess('');

    try {
      await clinicService.deleteClinicCategory(item.id);
      setSuccess('Category deleted successfully.');

      if (items.length === 1 && page > 1) {
        setPage((current) => current - 1);
      } else {
        await load();
      }
    } catch (e) {
      setError(errorMessage(e));
    }
  };

  return (
    <div className="space-y-6">

      {/* Page Header */}
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-sm font-semibold text-teal-700">
            Platform settings
          </p>

          <h1 className="mt-1 text-2xl font-bold text-slate-900">
            Clinic Categories
          </h1>

          <p className="mt-1 text-sm text-slate-600">
            Manage the specialities clinics can select during
            registration and profile setup.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <div className="rounded-xl bg-teal-50 px-4 py-2.5 text-sm text-teal-900">
            <strong>{pagination.total}</strong> Categories
          </div>

          {/* Top-right Add Category button */}
          <Button onClick={openCreateModal}>
            <Plus className="mr-2 inline h-4 w-4" />
            Add Category
          </Button>
        </div>
      </header>

      {error && !modalOpen && (
        <ErrorMessage message={error} />
      )}

      {success && (
        <SuccessMessage message={success} />
      )}

      {/* Category Form Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center overflow-y-auto bg-slate-950/50 p-4 backdrop-blur-sm"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) closeModal();
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="category-modal-title"
            className="my-auto w-full max-w-xl overflow-hidden rounded-2xl bg-white shadow-2xl"
          >
            {/* Modal Header */}
            <div className="flex items-center justify-between border-b border-slate-200 px-6 py-5">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-teal-50">
                  <Tags className="h-5 w-5 text-teal-700" />
                </div>

                <div>
                  <h2
                    id="category-modal-title"
                    className="text-lg font-bold text-slate-900"
                  >
                    {editing ? 'Edit Category' : 'Add New Category'}
                  </h2>

                  <p className="text-xs text-slate-500">
                    {editing
                      ? 'Update clinic category information.'
                      : 'Enter the details of the new clinic category.'}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={closeModal}
                disabled={saving}
                className="rounded-lg p-2 text-slate-500 hover:bg-slate-100"
                aria-label="Close modal"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Modal Form */}
            <form onSubmit={submit}>
              <div className="space-y-4 p-6">

                {error && <ErrorMessage message={error} />}

                <div>
                  <label className="text-sm font-medium text-slate-700">
                    Category Name *
                  </label>

                  <input
                    required
                    minLength={2}
                    maxLength={120}
                    value={form.name}
                    onChange={(e) =>
                      setForm({ ...form, name: e.target.value })
                    }
                    className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-100"
                    placeholder="e.g. Cardiology"
                  />
                </div>

                <div>
                  <label className="text-sm font-medium text-slate-700">
                    Category Code
                  </label>

                  <input
                    maxLength={140}
                    value={form.code}
                    onChange={(e) =>
                      setForm({ ...form, code: e.target.value })
                    }
                    className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-100"
                    placeholder="e.g. CARDIOLOGY"
                  />

                  <p className="mt-1 text-xs text-slate-500">
                    Leave blank to generate automatically if supported by the backend.
                  </p>
                </div>

                <div>
                  <label className="text-sm font-medium text-slate-700">
                    Description
                  </label>

                  <textarea
                    rows={3}
                    maxLength={2000}
                    value={form.description}
                    onChange={(e) =>
                      setForm({ ...form, description: e.target.value })
                    }
                    className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-100"
                    placeholder="Describe this clinic speciality..."
                  />
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label className="text-sm font-medium text-slate-700">
                      Icon Name
                    </label>

                    <input
                      maxLength={80}
                      value={form.icon}
                      onChange={(e) =>
                        setForm({ ...form, icon: e.target.value })
                      }
                      className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-100"
                      placeholder="e.g. heart-pulse"
                    />
                  </div>

                  <div>
                    <label className="text-sm font-medium text-slate-700">
                      Status
                    </label>

                    <select
                      value={form.status}
                      onChange={(e) =>
                        setForm({ ...form, status: e.target.value })
                      }
                      className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-100"
                    >
                      <option value="active">Active</option>
                      <option value="inactive">Inactive</option>
                    </select>
                  </div>
                </div>
              </div>

              {/* Modal Footer */}
              <div className="flex flex-wrap justify-end gap-3 border-t border-slate-200 bg-slate-50 px-6 py-4">
                <Button
                  type="button"
                  variant="secondary"
                  disabled={saving}
                  onClick={closeModal}
                >
                  Cancel
                </Button>

                <Button type="submit" disabled={saving}>
                  {saving
                    ? 'Saving...'
                    : editing
                      ? 'Save Changes'
                      : 'Create Category'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Categories Table */}
      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">

        {/* Search and Filters */}
        <div className="flex flex-wrap gap-3 border-b border-slate-100 p-4">
          <div className="relative min-w-[220px] flex-1">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />

            <input
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              className="w-full rounded-xl border border-slate-300 py-2 pl-9 pr-3 text-sm outline-none focus:border-teal-600"
              placeholder="Search categories..."
            />
          </div>

          <select
            value={status}
            onChange={(e) => {
              setStatus(e.target.value);
              setPage(1);
            }}
            className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
          >
            <option value="all">All Statuses</option>
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
          </select>
        </div>

        {/* Table Content */}
        {loading ? (
          <div className="p-10">
            <LoadingSpinner />
          </div>
        ) : items.length === 0 ? (
          <div className="p-12 text-center">
            <Activity className="mx-auto h-8 w-8 text-slate-300" />

            <p className="mt-3 font-medium text-slate-700">
              No categories found
            </p>

            <p className="mt-1 text-sm text-slate-500">
              Create a category or change the search filters.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-5 py-3">Category</th>
                  <th className="px-5 py-3">Code</th>
                  <th className="px-5 py-3">Clinics</th>
                  <th className="px-5 py-3">Status</th>
                  <th className="px-5 py-3 text-right">Actions</th>
                </tr>
              </thead>

              <tbody className="divide-y divide-slate-100">
                {items.map((item) => (
                  <tr key={item.id}>
                    <td className="px-5 py-4">
                      <p className="font-semibold text-slate-900">
                        {item.name}
                      </p>

                      {item.description && (
                        <p className="mt-1 max-w-md text-xs text-slate-500">
                          {item.description}
                        </p>
                      )}
                    </td>

                    <td className="px-5 py-4 font-mono text-xs text-slate-600">
                      {item.code}
                    </td>

                    <td className="px-5 py-4">
                      <span className="inline-flex items-center gap-1 text-slate-700">
                        <Building2 className="h-4 w-4 text-slate-400" />
                        {item.clinicCount}
                      </span>
                    </td>

                    <td className="px-5 py-4">
                      <div className="flex items-center gap-2">
                        <StatusToggle active={item.status === 'active'} label={`${item.name} category`} onChange={() => toggle(item)} />
                        <span className={`text-xs font-semibold capitalize ${item.status === 'active' ? 'text-emerald-700' : 'text-slate-500'}`}>{item.status}</span>
                      </div>
                    </td>

                    <td className="px-5 py-4">
                      <div className="flex justify-end gap-2">
                        <button
                          onClick={() => openEditModal(item)}
                          className="rounded-lg p-2 text-slate-600 hover:bg-slate-100"
                          aria-label={`Edit ${item.name}`}
                        >
                          <Pencil className="h-4 w-4" />
                        </button>

                        <button
                          onClick={() => remove(item)}
                          disabled={item.clinicCount > 0}
                          title={
                            item.clinicCount
                              ? 'In-use categories cannot be deleted. Deactivate instead.'
                              : 'Delete category'
                          }
                          className="rounded-lg p-2 text-red-600 hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-30"
                          aria-label={`Delete ${item.name}`}
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* Pagination */}
        <div className="flex items-center justify-between border-t border-slate-100 px-5 py-3 text-sm text-slate-600">
          <span>
            Page {pagination.page} of {pagination.totalPages}
          </span>

          <div className="flex gap-2">
            <Button
              variant="secondary"
              disabled={page <= 1 || loading}
              onClick={() => setPage((p) => p - 1)}
            >
              Previous
            </Button>

            <Button
              variant="secondary"
              disabled={page >= pagination.totalPages || loading}
              onClick={() => setPage((p) => p + 1)}
            >
              Next
            </Button>
          </div>
        </div>
      </section>
    </div>
  );
}
