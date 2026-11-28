import { useEffect, useState } from 'react';
import Input, { Select } from '../common/Input';
import MobileInput from '../common/MobileInput';
import Button from '../common/Button';
import ErrorMessage from '../common/ErrorMessage';
import LoadingSpinner from '../common/LoadingSpinner';
import BranchAssignment from './BranchAssignment';
import { roleService } from '../../services/roleService';
import { clinicService } from '../../services/clinicService';
import { errorMessage, fieldErrors } from '../../services/api';
import { isEmail, isMobile } from '../../utils/validators';
import { EMPLOYMENT_TYPES } from '../../utils/constants';

/** mode="create" sends an invitation; mode="edit" updates role / branches / employment type. */
export default function EmployeeForm({ mode = 'create', initial, onSubmit, onCancel }) {
  const [form, setForm] = useState({ name: '', email: '', mobile: '', roleId: '', employmentType: '', branchIds: [], expiresInHours: 48, ...initial });
  const [roles, setRoles] = useState([]);
  const [branches, setBranches] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [errors, setErrors] = useState({});
  const [error, setError] = useState('');
  const edit = mode === 'edit';
  const nameLocked = edit && initial?.userStatus !== 'pending';

  useEffect(() => {
    Promise.all([roleService.list(), clinicService.branches()])
      .then(([r, b]) => {
        // The server enforces assignability; hiding the owner role here is only a convenience.
        setRoles(r.data.roles.filter((x) => x.isActive && x.slug !== 'clinic_owner'));
        setBranches(b.data.branches);
      })
      .catch((e) => setError(errorMessage(e)))
      .finally(() => setLoading(false));
  }, []);

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const submit = async (e) => {
    e.preventDefault();
    const next = {};
    if (!nameLocked && form.name.trim().length < 2) next.name = 'Enter the employee\'s name';
    if (!edit) {
      if (!form.email && !form.mobile) next.email = 'Provide an email address or a mobile number';
      if (form.email && !isEmail(form.email)) next.email = 'Enter a valid email address';
      if (form.mobile && !isMobile(form.mobile)) next.mobile = 'Enter a valid mobile number';
    }
    if (!form.roleId) next.roleId = 'Select a role';
    setErrors(next); setError('');
    if (Object.keys(next).length) return;
    setSaving(true);
    try {
      const body = { roleId: Number(form.roleId), branchIds: form.branchIds, employmentType: form.employmentType || undefined };
      if (edit) { if (!nameLocked) body.name = form.name.trim(); }
      else Object.assign(body, { name: form.name.trim(), email: form.email || undefined, mobile: form.mobile || undefined, expiresInHours: Number(form.expiresInHours) || undefined });
      await onSubmit(body);
    } catch (err) {
      setErrors(fieldErrors(err));
      setError(errorMessage(err));
    } finally { setSaving(false); }
  };

  if (loading) return <LoadingSpinner />;

  return (
    <form onSubmit={submit} className="space-y-6" noValidate>
      <ErrorMessage>{error}</ErrorMessage>
      <div className="grid gap-4 sm:grid-cols-2">
        <Input label="Employee name" value={form.name} onChange={set('name')} error={errors.name} disabled={nameLocked} hint={nameLocked ? 'Employees manage their own name once their account is active.' : undefined} required />
        <Select label="Role" value={form.roleId} onChange={set('roleId')} error={errors.roleId} placeholder="Select a role" options={roles.map((r) => ({ value: r.id, label: `${r.name}${r.isSystem ? '' : ' (custom)'}` }))} required />
        <Input label="Email" type="email" value={form.email || ''} onChange={set('email')} error={errors.email} disabled={edit} />
        <MobileInput label="Mobile" value={form.mobile || ''} onChange={(value) => setForm((f) => ({ ...f, mobile: value }))} error={errors.mobile} disabled={edit} />
        <Select label="Employment type" value={form.employmentType || ''} onChange={set('employmentType')} options={EMPLOYMENT_TYPES} />
        {!edit && <Input label="Invitation expiry (hours)" type="number" min="1" max="336" value={form.expiresInHours} onChange={set('expiresInHours')} error={errors.expiresInHours} />}
      </div>
      <BranchAssignment branches={branches} selected={form.branchIds} onChange={(branchIds) => setForm({ ...form, branchIds })} />
      <div className="flex gap-3">
        <Button type="submit" loading={saving}>{edit ? 'Save changes' : 'Send invitation'}</Button>
        <Button variant="secondary" onClick={onCancel}>Cancel</Button>
      </div>
    </form>
  );
}
