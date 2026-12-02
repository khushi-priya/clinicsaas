import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Copy } from 'lucide-react';
import PermissionMatrix from '../../components/roles/PermissionMatrix';
import Button from '../../components/common/Button';
import ErrorMessage from '../../components/common/ErrorMessage';
import SuccessMessage from '../../components/common/SuccessMessage';
import LoadingSpinner from '../../components/common/LoadingSpinner';
import { roleService } from '../../services/roleService';
import { errorMessage } from '../../services/api';
import { usePermissions } from '../../hooks/usePermissions';

/** Role Permission Matrix page: /clinic/roles/:id/permissions */
export default function RolePermissions() {
  const { canAny } = usePermissions();
  const navigate = useNavigate();
  const { id } = useParams();
  const [role, setRole] = useState(null);
  const [modules, setModules] = useState([]);
  const [selected, setSelected] = useState([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState('');
  const [original, setOriginal] = useState([]);
  const [customizing, setCustomizing] = useState(false);

  useEffect(() => {
    Promise.all([roleService.get(id), roleService.catalog()])
      .then(([r, c]) => { setRole(r.data.role); const perms = r.data.role.permissions.map((p) => p.slug); setSelected(perms); setOriginal(perms); setModules(c.data.modules); })
      .catch((e) => setError(errorMessage(e)));
  }, [id]);

  const save = async () => {
    setSaving(true); setError(''); setDone('');
    try { const res = await roleService.setPermissions(id, selected); setRole(res.data.role); const perms = res.data.role.permissions.map((p) => p.slug); setSelected(perms); setOriginal(perms); setDone('Permissions saved. Changes apply immediately to everyone with this role.'); }
    catch (e) { setError(errorMessage(e)); } finally { setSaving(false); }
  };

  const customizeSystemRole = async () => {
    setCustomizing(true); setError(''); setDone('');
    try {
      const response = await roleService.duplicate(id);
      const copy = response.data.role;
      navigate(`/clinic/roles/${copy.id}/permissions`, { replace: true });
    } catch (e) { setError(errorMessage(e)); }
    finally { setCustomizing(false); }
  };

  if (!role && !error) return <LoadingSpinner />;
  const readOnly = role && (!role.isEditable || !canAny(['roles.update', 'roles.assign_permissions']));
  const dirty = [...selected].sort().join('|') !== [...original].sort().join('|');

  return (
    <div className="space-y-6">
      <div>
        <Link to={role ? `/clinic/roles/${role.id}` : '/clinic/roles'} className="text-sm text-primary-700 hover:underline">← Back</Link>
        <h1 className="mt-2 text-2xl font-semibold text-slate-900">{role ? `${role.name} — permissions` : 'Permissions'}</h1>
        {readOnly && <p className="mt-1 text-sm text-slate-500">System role templates are shared across clinics. Customize a clinic-only copy to edit its permissions.</p>}
      </div>
      <ErrorMessage>{error}</ErrorMessage>
      <SuccessMessage>{done}</SuccessMessage>
      {role?.isSystem && canAny(['roles.create']) && <Button icon={Copy} loading={customizing} onClick={customizeSystemRole}>Customize this role</Button>}
      {role && !readOnly && <p className={`text-sm ${dirty ? 'font-medium text-amber-700' : 'text-slate-500'}`}>{dirty ? 'Unsaved permission changes' : 'All changes saved'}</p>}
      {role && <PermissionMatrix modules={modules} selected={selected} onChange={setSelected} readOnly={readOnly} />}
      {role && !readOnly && <div className="flex gap-3"><Button onClick={save} loading={saving} disabled={!dirty}>Save permissions</Button>{dirty && <Button variant="secondary" onClick={() => setSelected(original)}>Discard changes</Button>}</div>}
    </div>
  );
}
