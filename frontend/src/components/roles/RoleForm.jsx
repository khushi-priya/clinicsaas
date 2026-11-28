import { useEffect, useState } from 'react';
import Input, { Textarea } from '../common/Input';
import Button from '../common/Button';
import ErrorMessage from '../common/ErrorMessage';
import LoadingSpinner from '../common/LoadingSpinner';
import PermissionMatrix from './PermissionMatrix';
import { roleService } from '../../services/roleService';
import { errorMessage, fieldErrors } from '../../services/api';

/** withPermissions=false renders only name/description (edit page); true includes the matrix (create page). */
export default function RoleForm({ initial = { name: '', description: '', permissions: [] }, onSubmit, submitLabel = 'Save role', withPermissions = true, onCancel }) {
  const [form, setForm] = useState(initial);
  const [modules, setModules] = useState([]);
  const [loading, setLoading] = useState(withPermissions);
  const [saving, setSaving] = useState(false);
  const [errors, setErrors] = useState({});
  const [error, setError] = useState('');

  useEffect(() => {
    if (!withPermissions) return;
    roleService.catalog().then((res) => setModules(res.data.modules)).catch((e) => setError(errorMessage(e))).finally(() => setLoading(false));
  }, [withPermissions]);

  const submit = async (e) => {
    e.preventDefault();
    const next = {};
    if (form.name.trim().length < 2) next.name = 'Role name must be at least 2 characters';
    setErrors(next); setError('');
    if (Object.keys(next).length) return;
    setSaving(true);
    try {
      await onSubmit({ name: form.name.trim(), description: form.description?.trim() || undefined, ...(withPermissions ? { permissions: form.permissions } : {}) });
    } catch (err) {
      setErrors(fieldErrors(err));
      setError(errorMessage(err));
    } finally { setSaving(false); }
  };

  return (
    <form onSubmit={submit} className="space-y-6" noValidate>
      <ErrorMessage>{error}</ErrorMessage>
      <div className="grid gap-4 sm:grid-cols-2">
        <Input label="Role name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} error={errors.name} placeholder="e.g. Front Desk Manager" required />
        <Textarea label="Description" value={form.description || ''} onChange={(e) => setForm({ ...form, description: e.target.value })} error={errors.description} rows={2} />
      </div>
      {withPermissions && (
        <section>
          <h2 className="mb-1 text-sm font-semibold text-slate-800">Permissions</h2>
          <p className="mb-3 text-xs text-slate-500">You can only grant permissions that you hold yourself. Greyed-out options are above your own access.</p>
          {loading ? <LoadingSpinner label="Loading permissions…" /> : <PermissionMatrix modules={modules} selected={form.permissions} onChange={(permissions) => setForm({ ...form, permissions })} />}
        </section>
      )}
      <div className="flex gap-3">
        <Button type="submit" loading={saving}>{submitLabel}</Button>
        {onCancel && <Button variant="secondary" onClick={onCancel}>Cancel</Button>}
      </div>
    </form>
  );
}
